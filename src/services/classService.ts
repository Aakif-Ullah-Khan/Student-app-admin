import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  updateDoc,
  writeBatch,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore'
import { db } from '../lib/firebase'
import type { ClassDoc, ClassSubjectDraft } from '../types/models'
import {
  buildClassDocId,
  compareNatural,
  normalizeClassName,
} from '../utils/formatters'
import { logAdminAction } from './auditService'

export const CLASSES_COLLECTION = 'classes'

function mapClassSnapshot(id: string, data: Record<string, unknown>): ClassDoc {
  return {
    id: typeof data.id === 'string' ? data.id : id,
    name: typeof data.name === 'string' ? data.name : 'Untitled Class',
    subject: typeof data.subject === 'string' ? data.subject : 'General',
    section: typeof data.section === 'string' ? data.section : '',
    room: typeof data.room === 'string' ? data.room : '',
    time: typeof data.time === 'string' ? data.time : '',
    teacherId: typeof data.teacherId === 'string' ? data.teacherId : null,
    teacherName:
      typeof data.teacherName === 'string' ? data.teacherName : '',
    studentCount:
      typeof data.studentCount === 'number' ? data.studentCount : 0,
    isArchived: Boolean(data.isArchived),
    createdBy: typeof data.createdBy === 'string' ? data.createdBy : '',
    createdAt: (data.createdAt as Timestamp | undefined) ?? null,
    updatedAt: (data.updatedAt as Timestamp | undefined) ?? null,
  }
}

function makeClassKey(name: string, subject: string, section: string): string {
  return [
    name.trim().toLowerCase(),
    section.trim().toLowerCase(),
    subject.trim().toLowerCase(),
  ].join('::')
}

export function subscribeClasses(
  onData: (classes: ClassDoc[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    collection(db, CLASSES_COLLECTION),
    (snapshot) => {
      const items = snapshot.docs.map((docSnap) =>
        mapClassSnapshot(docSnap.id, docSnap.data()),
      )
      items.sort((a, b) => {
        const byName = compareNatural(a.name, b.name)
        if (byName !== 0) return byName
        const bySection = compareNatural(a.section, b.section)
        if (bySection !== 0) return bySection
        return compareNatural(a.subject, b.subject)
      })
      onData(items)
    },
    onError,
  )
}

export interface CreateClassBatchInput {
  className: string
  section: string
  subjects: ClassSubjectDraft[]
  existingClasses: ClassDoc[]
  adminUid: string
  adminName: string
}

export interface CreateClassBatchResult {
  createdCount: number
  createdIds: string[]
  skippedSubjects: string[]
}

/**
 * Creates one Firestore `classes/{classId}` document per subject inside the target class tab.
 */
export async function createClassSubjectsBatch({
  className,
  section,
  subjects,
  existingClasses,
  adminUid,
  adminName,
}: CreateClassBatchInput): Promise<CreateClassBatchResult> {
  const normalizedName = normalizeClassName(className)
  const trimmedSection = section.trim()

  const activeKeys = new Set(
    existingClasses
      .filter((item) => !item.isArchived)
      .map((item) => makeClassKey(item.name, item.subject, item.section)),
  )
  const knownIds = new Set(existingClasses.map((item) => item.id))

  const batch = writeBatch(db)
  const createdIds: string[] = []
  const createdSubjects: string[] = []
  const skippedSubjects: string[] = []
  const seenInRequest = new Set<string>()

  for (const draft of subjects) {
    const trimmedSubject = draft.subject.trim()
    if (!trimmedSubject) continue

    const key = makeClassKey(normalizedName, trimmedSubject, trimmedSection)
    if (activeKeys.has(key) || seenInRequest.has(key)) {
      skippedSubjects.push(trimmedSubject)
      continue
    }
    seenInRequest.add(key)

    let candidateId = buildClassDocId(
      normalizedName,
      trimmedSubject,
      trimmedSection,
    )
    if (knownIds.has(candidateId)) {
      candidateId = `${candidateId}-${Date.now().toString(36)}`
    } else {
      const existingSnap = await getDoc(
        doc(db, CLASSES_COLLECTION, candidateId),
      )
      if (existingSnap.exists()) {
        candidateId = `${candidateId}-${Date.now().toString(36)}`
      }
    }

    knownIds.add(candidateId)
    createdIds.push(candidateId)
    createdSubjects.push(trimmedSubject)

    const classRef = doc(db, CLASSES_COLLECTION, candidateId)
    batch.set(classRef, {
      id: candidateId,
      name: normalizedName,
      subject: trimmedSubject,
      section: trimmedSection,
      room: draft.room.trim(),
      time: draft.time.trim(),
      teacherId: draft.teacherId || null,
      teacherName: draft.teacherId ? draft.teacherName.trim() : '',
      studentCount: 0,
      isArchived: false,
      createdBy: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  }

  if (createdIds.length > 0) {
    await batch.commit()
    await logAdminAction({
      action: 'CREATE_CLASSES',
      actorUid: adminUid,
      actorName: adminName,
      targetType: 'class',
      targetId: createdIds.join(','),
      details: `Created ${normalizedName}${trimmedSection ? ` (${trimmedSection})` : ''}: ${createdSubjects.join(', ')}`,
    })
  }

  return {
    createdCount: createdIds.length,
    createdIds,
    skippedSubjects,
  }
}

export interface UpdateClassInput {
  name: string
  subject: string
  section: string
  room: string
  time: string
}

export async function updateClassDetails(
  classId: string,
  input: UpdateClassInput,
  adminUid: string,
  adminName: string,
): Promise<void> {
  const normalizedName = normalizeClassName(input.name)
  const trimmedSubject = input.subject.trim()
  await updateDoc(doc(db, CLASSES_COLLECTION, classId), {
    name: normalizedName,
    subject: trimmedSubject,
    section: input.section.trim(),
    room: input.room.trim(),
    time: input.time.trim(),
    updatedAt: serverTimestamp(),
  })

  await logAdminAction({
    action: 'UPDATE_CLASS',
    actorUid: adminUid,
    actorName: adminName,
    targetType: 'class',
    targetId: classId,
    details: `Updated ${normalizedName} · ${trimmedSubject}`,
  })
}

export async function assignTeacherToClass(
  classId: string,
  classLabel: string,
  teacher: { uid: string; name: string } | null,
  adminUid: string,
  adminName: string,
): Promise<void> {
  await updateDoc(doc(db, CLASSES_COLLECTION, classId), {
    teacherId: teacher ? teacher.uid : null,
    teacherName: teacher ? teacher.name : '',
    updatedAt: serverTimestamp(),
  })

  await logAdminAction({
    action: teacher ? 'ASSIGN_TEACHER' : 'UNASSIGN_TEACHER',
    actorUid: adminUid,
    actorName: adminName,
    targetType: 'class',
    targetId: classId,
    details: teacher
      ? `Assigned ${classLabel} to ${teacher.name}`
      : `Unassigned teacher from ${classLabel}`,
  })
}

export async function setClassArchived(
  classId: string,
  classLabel: string,
  isArchived: boolean,
  adminUid: string,
  adminName: string,
): Promise<void> {
  await updateDoc(doc(db, CLASSES_COLLECTION, classId), {
    isArchived,
    updatedAt: serverTimestamp(),
  })

  await logAdminAction({
    action: isArchived ? 'ARCHIVE_CLASS' : 'RESTORE_CLASS',
    actorUid: adminUid,
    actorName: adminName,
    targetType: 'class',
    targetId: classId,
    details: `${isArchived ? 'Archived' : 'Restored'} ${classLabel}`,
  })
}

export async function deleteClassDoc(
  classId: string,
  classLabel: string,
  adminUid: string,
  adminName: string,
): Promise<void> {
  await deleteDoc(doc(db, CLASSES_COLLECTION, classId))

  await logAdminAction({
    action: 'DELETE_CLASS',
    actorUid: adminUid,
    actorName: adminName,
    targetType: 'class',
    targetId: classId,
    details: `Deleted ${classLabel}`,
  })
}
