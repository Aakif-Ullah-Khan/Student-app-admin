import { deleteApp, initializeApp } from 'firebase/app'
import {
  createUserWithEmailAndPassword,
  deleteUser,
  initializeAuth,
  inMemoryPersistence,
  signOut,
  updateProfile,
} from 'firebase/auth'
import {
  collection,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore'
import { app, db } from '../lib/firebase'
import type { ApprovalStatus, UserProfile, UserRole } from '../types/models'
import { compareNatural } from '../utils/formatters'
import { logAdminAction } from './auditService'

export const USERS_COLLECTION = 'users'

function normalizeApprovalStatus(
  rawStatus: unknown,
  role: UserRole,
  isActive: unknown,
): ApprovalStatus {
  if (
    rawStatus === 'pending' ||
    rawStatus === 'approved' ||
    rawStatus === 'rejected'
  ) {
    return rawStatus
  }
  if (role === 'admin') return 'approved'
  return isActive === true ? 'approved' : 'pending'
}

export function mapUserSnapshot(
  uid: string,
  data: Record<string, unknown>,
): UserProfile {
  const role: UserRole = data.role === 'admin' ? 'admin' : 'teacher'
  const approvalStatus = normalizeApprovalStatus(
    data.approvalStatus,
    role,
    data.isActive,
  )
  const isActive =
    typeof data.isActive === 'boolean'
      ? data.isActive
      : role === 'admin' || approvalStatus === 'approved'

  return {
    uid: typeof data.uid === 'string' ? data.uid : uid,
    name: typeof data.name === 'string' ? data.name : '',
    email: typeof data.email === 'string' ? data.email : '',
    role,
    approvalStatus,
    isActive,
    rejectionReason:
      typeof data.rejectionReason === 'string' ? data.rejectionReason : '',
    approvedBy:
      typeof data.approvedBy === 'string' ? data.approvedBy : null,
    approvedAt: (data.approvedAt as Timestamp | undefined) ?? null,
    phone: typeof data.phone === 'string' ? data.phone : '',
    department: typeof data.department === 'string' ? data.department : '',
    createdAt: (data.createdAt as Timestamp | undefined) ?? null,
    updatedAt: (data.updatedAt as Timestamp | undefined) ?? null,
  }
}

export function subscribeUsers(
  onData: (users: UserProfile[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    collection(db, USERS_COLLECTION),
    (snapshot) => {
      const items = snapshot.docs.map((docSnap) =>
        mapUserSnapshot(docSnap.id, docSnap.data()),
      )
      items.sort((a, b) => compareNatural(a.name || a.email, b.name || b.email))
      onData(items)
    },
    onError,
  )
}

export interface CreateUserByAdminInput {
  name: string
  email: string
  password: string
  role: UserRole
  phone?: string
  department?: string
  adminUid: string
  adminName: string
}

/**
 * Creates a Firebase Auth user using an isolated in-memory secondary Firebase app
 * so the currently logged-in Admin session stays active, then saves `users/{uid}`.
 */
export async function createUserAccountByAdmin({
  name,
  email,
  password,
  role,
  phone = '',
  department = '',
  adminUid,
  adminName,
}: CreateUserByAdminInput): Promise<string> {
  const cleanName = name.trim()
  const cleanEmail = email.trim().toLowerCase()
  const cleanPhone = phone.trim()
  const cleanDepartment = department.trim()

  const secondaryApp = initializeApp(
    app.options,
    `user-creator-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  )
  const secondaryAuth = initializeAuth(secondaryApp, {
    persistence: inMemoryPersistence,
  })

  try {
    const credential = await createUserWithEmailAndPassword(
      secondaryAuth,
      cleanEmail,
      password,
    )

    try {
      await updateProfile(credential.user, { displayName: cleanName })

      await setDoc(doc(db, USERS_COLLECTION, credential.user.uid), {
        uid: credential.user.uid,
        name: cleanName,
        email: cleanEmail,
        role,
        approvalStatus: 'approved',
        isActive: true,
        ...(cleanPhone ? { phone: cleanPhone } : {}),
        ...(cleanDepartment ? { department: cleanDepartment } : {}),
        approvedBy: adminUid || null,
        approvedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    } catch (error) {
      await deleteUser(credential.user).catch(() => {})
      throw error
    }

    await logAdminAction({
      action: 'CREATE_USER',
      actorUid: adminUid,
      actorName: adminName,
      targetType: 'user',
      targetId: credential.user.uid,
      details: `Created ${role} account for ${cleanName} (${cleanEmail})`,
    })

    return credential.user.uid
  } finally {
    await signOut(secondaryAuth).catch(() => {})
    await deleteApp(secondaryApp).catch(() => {})
  }
}

export async function updateUserRole(
  targetUser: UserProfile,
  nextRole: UserRole,
  adminUid: string,
  adminName: string,
): Promise<void> {
  if (targetUser.role === nextRole) return

  await updateDoc(doc(db, USERS_COLLECTION, targetUser.uid), {
    role: nextRole,
    ...(nextRole === 'admin'
      ? {
          approvalStatus: 'approved',
          isActive: true,
        }
      : {}),
    updatedAt: serverTimestamp(),
  })

  await logAdminAction({
    action: 'CHANGE_USER_ROLE',
    actorUid: adminUid,
    actorName: adminName,
    targetType: 'user',
    targetId: targetUser.uid,
    details: `Changed role for ${targetUser.name || targetUser.email} from ${targetUser.role} to ${nextRole}`,
  })
}

export async function approveTeacher(
  teacher: UserProfile,
  adminUid: string,
  adminName: string,
): Promise<void> {
  await updateDoc(doc(db, USERS_COLLECTION, teacher.uid), {
    approvalStatus: 'approved',
    isActive: true,
    rejectionReason: '',
    approvedBy: adminUid,
    approvedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })

  await logAdminAction({
    action: 'APPROVE_TEACHER',
    actorUid: adminUid,
    actorName: adminName,
    targetType: 'user',
    targetId: teacher.uid,
    details: `Approved teacher ${teacher.name || teacher.email}`,
  })
}

export async function rejectTeacher(
  teacher: UserProfile,
  reason: string,
  adminUid: string,
  adminName: string,
): Promise<void> {
  await updateDoc(doc(db, USERS_COLLECTION, teacher.uid), {
    approvalStatus: 'rejected',
    isActive: false,
    rejectionReason: reason.trim(),
    updatedAt: serverTimestamp(),
  })

  await logAdminAction({
    action: 'REJECT_TEACHER',
    actorUid: adminUid,
    actorName: adminName,
    targetType: 'user',
    targetId: teacher.uid,
    details: `Rejected teacher ${teacher.name || teacher.email}${reason.trim() ? `: ${reason.trim()}` : ''}`,
  })
}

export async function setTeacherActiveStatus(
  teacher: UserProfile,
  isActive: boolean,
  adminUid: string,
  adminName: string,
): Promise<void> {
  await updateDoc(doc(db, USERS_COLLECTION, teacher.uid), {
    isActive,
    ...(isActive ? { approvalStatus: 'approved' } : {}),
    updatedAt: serverTimestamp(),
  })

  await logAdminAction({
    action: isActive ? 'REACTIVATE_TEACHER' : 'SUSPEND_TEACHER',
    actorUid: adminUid,
    actorName: adminName,
    targetType: 'user',
    targetId: teacher.uid,
    details: `${isActive ? 'Reactivated' : 'Suspended'} ${teacher.name || teacher.email}`,
  })
}
