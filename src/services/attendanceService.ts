import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore'
import { db } from '../lib/firebase'
import type {
  AttendanceDoc,
  AttendanceStatus,
  AttendanceSummary,
} from '../types/models'
import { compareNatural } from '../utils/formatters'
import { logAdminAction } from './auditService'

export const ATTENDANCE_COLLECTION = 'attendance'

function computeSummary(
  records: Record<string, AttendanceStatus>,
): AttendanceSummary {
  const values = Object.values(records)
  let present = 0
  let absent = 0
  let late = 0

  for (const status of values) {
    if (status === 'present') present += 1
    else if (status === 'absent') absent += 1
    else if (status === 'late') late += 1
  }

  return {
    present,
    absent,
    late,
    total: values.length,
  }
}

function mapAttendanceSnapshot(
  id: string,
  data: Record<string, unknown>,
): AttendanceDoc {
  const rawRecords =
    data.records && typeof data.records === 'object'
      ? (data.records as Record<string, AttendanceStatus>)
      : {}
  const summaryData =
    data.summary && typeof data.summary === 'object'
      ? (data.summary as Partial<AttendanceSummary>)
      : undefined
  const computed = computeSummary(rawRecords)

  return {
    id: typeof data.id === 'string' ? data.id : id,
    date: typeof data.date === 'string' ? data.date : '',
    classId: typeof data.classId === 'string' ? data.classId : '',
    className: typeof data.className === 'string' ? data.className : '',
    subject: typeof data.subject === 'string' ? data.subject : '',
    teacherId: typeof data.teacherId === 'string' ? data.teacherId : '',
    markedByUid: typeof data.markedByUid === 'string' ? data.markedByUid : '',
    markedByName:
      typeof data.markedByName === 'string' ? data.markedByName : '',
    isLocked: Boolean(data.isLocked),
    summary: {
      present:
        typeof summaryData?.present === 'number'
          ? summaryData.present
          : computed.present,
      absent:
        typeof summaryData?.absent === 'number'
          ? summaryData.absent
          : computed.absent,
      late:
        typeof summaryData?.late === 'number'
          ? summaryData.late
          : computed.late,
      total:
        typeof summaryData?.total === 'number'
          ? summaryData.total
          : computed.total,
    },
    records: rawRecords,
    createdAt: (data.createdAt as Timestamp | undefined) ?? null,
    updatedAt: (data.updatedAt as Timestamp | undefined) ?? null,
  }
}

export function subscribeAttendanceByDate(
  date: string,
  onData: (sessions: AttendanceDoc[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  const attendanceQuery = query(
    collection(db, ATTENDANCE_COLLECTION),
    where('date', '==', date),
  )

  return onSnapshot(
    attendanceQuery,
    (snapshot) => {
      const items = snapshot.docs.map((docSnap) =>
        mapAttendanceSnapshot(docSnap.id, docSnap.data()),
      )
      items.sort((a, b) => {
        const byClass = compareNatural(a.className, b.className)
        return byClass !== 0 ? byClass : compareNatural(a.subject, b.subject)
      })
      onData(items)
    },
    onError,
  )
}

export async function setAttendanceLock(
  session: AttendanceDoc,
  isLocked: boolean,
  adminUid: string,
  adminName: string,
): Promise<void> {
  await updateDoc(doc(db, ATTENDANCE_COLLECTION, session.id), {
    isLocked,
    updatedAt: serverTimestamp(),
  })

  await logAdminAction({
    action: isLocked ? 'LOCK_ATTENDANCE' : 'UNLOCK_ATTENDANCE',
    actorUid: adminUid,
    actorName: adminName,
    targetType: 'attendance',
    targetId: session.id,
    details: `${isLocked ? 'Locked' : 'Unlocked'} attendance for ${session.className} · ${session.subject} (${session.date})`,
  })
}

export async function overrideAttendanceStatus(
  session: AttendanceDoc,
  studentId: string,
  nextStatus: AttendanceStatus,
  adminUid: string,
  adminName: string,
): Promise<void> {
  const updatedRecords: Record<string, AttendanceStatus> = {
    ...session.records,
    [studentId]: nextStatus,
  }
  const updatedSummary = computeSummary(updatedRecords)

  await updateDoc(doc(db, ATTENDANCE_COLLECTION, session.id), {
    records: updatedRecords,
    summary: updatedSummary,
    updatedAt: serverTimestamp(),
  })

  await logAdminAction({
    action: 'OVERRIDE_ATTENDANCE',
    actorUid: adminUid,
    actorName: adminName,
    targetType: 'attendance',
    targetId: session.id,
    details: `Set student ${studentId} to "${nextStatus}" on ${session.date} (${session.className} · ${session.subject})`,
  })
}
