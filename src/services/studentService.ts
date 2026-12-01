import {
  collection,
  doc,
  increment,
  onSnapshot,
  serverTimestamp,
  updateDoc,
  writeBatch,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore'
import { db } from '../lib/firebase'
import type { StudentDoc } from '../types/models'
import { compareNatural } from '../utils/formatters'
import { logAdminAction } from './auditService'
import { CLASSES_COLLECTION } from './classService'

const STUDENTS_SUBCOLLECTION = 'students'

export interface StudentInput {
  rollNo: string
  name: string
  guardianName: string
  guardianPhone: string
}

function mapStudentSnapshot(
  id: string,
  classId: string,
  data: Record<string, unknown>,
): StudentDoc {
  return {
    id: typeof data.id === 'string' ? data.id : id,
    classId: typeof data.classId === 'string' ? data.classId : classId,
    rollNo: typeof data.rollNo === 'string' ? data.rollNo : '',
    name: typeof data.name === 'string' ? data.name : '',
    guardianName:
      typeof data.guardianName === 'string' ? data.guardianName : '',
    guardianPhone:
      typeof data.guardianPhone === 'string' ? data.guardianPhone : '',
    isActive: data.isActive !== false,
    createdBy: typeof data.createdBy === 'string' ? data.createdBy : '',
    createdAt: (data.createdAt as Timestamp | undefined) ?? null,
    updatedAt: (data.updatedAt as Timestamp | undefined) ?? null,
  }
}

export function subscribeClassStudents(
  classId: string,
  onData: (students: StudentDoc[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  const studentsRef = collection(
    db,
    CLASSES_COLLECTION,
    classId,
    STUDENTS_SUBCOLLECTION,
  )

  return onSnapshot(
    studentsRef,
    (snapshot) => {
      const items = snapshot.docs.map((docSnap) =>
        mapStudentSnapshot(docSnap.id, classId, docSnap.data()),
      )
      items.sort((a, b) => {
        const byRoll = compareNatural(a.rollNo, b.rollNo)
        return byRoll !== 0 ? byRoll : compareNatural(a.name, b.name)
      })
      onData(items)
    },
    onError,
  )
}

export async function addStudentToClass(
  classId: string,
  classLabel: string,
  input: StudentInput,
  adminUid: string,
  adminName: string,
): Promise<string> {
  const studentRef = doc(
    collection(db, CLASSES_COLLECTION, classId, STUDENTS_SUBCOLLECTION),
  )
  const classRef = doc(db, CLASSES_COLLECTION, classId)
  const batch = writeBatch(db)

  batch.set(studentRef, {
    id: studentRef.id,
    classId,
    rollNo: input.rollNo.trim(),
    name: input.name.trim(),
    guardianName: input.guardianName.trim(),
    guardianPhone: input.guardianPhone.trim(),
    isActive: true,
    createdBy: adminUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })

  batch.update(classRef, {
    studentCount: increment(1),
    updatedAt: serverTimestamp(),
  })

  await batch.commit()
  await logAdminAction({
    action: 'ADD_STUDENT',
    actorUid: adminUid,
    actorName: adminName,
    targetType: 'student',
    targetId: studentRef.id,
    details: `Added ${input.name.trim()} (Roll ${input.rollNo.trim()}) to ${classLabel}`,
  })

  return studentRef.id
}

export async function bulkImportStudents(
  classId: string,
  classLabel: string,
  rows: StudentInput[],
  adminUid: string,
  adminName: string,
): Promise<number> {
  const validRows = rows.filter((row) => row.name.trim() && row.rollNo.trim())
  if (validRows.length === 0) return 0

  const chunkSize = 400
  const classRef = doc(db, CLASSES_COLLECTION, classId)

  for (let start = 0; start < validRows.length; start += chunkSize) {
    const chunk = validRows.slice(start, start + chunkSize)
    const batch = writeBatch(db)

    for (const row of chunk) {
      const studentRef = doc(
        collection(db, CLASSES_COLLECTION, classId, STUDENTS_SUBCOLLECTION),
      )
      batch.set(studentRef, {
        id: studentRef.id,
        classId,
        rollNo: row.rollNo.trim(),
        name: row.name.trim(),
        guardianName: row.guardianName.trim(),
        guardianPhone: row.guardianPhone.trim(),
        isActive: true,
        createdBy: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    }

    batch.update(classRef, {
      studentCount: increment(chunk.length),
      updatedAt: serverTimestamp(),
    })

    await batch.commit()
  }

  await logAdminAction({
    action: 'BULK_IMPORT_STUDENTS',
    actorUid: adminUid,
    actorName: adminName,
    targetType: 'class',
    targetId: classId,
    details: `Imported ${validRows.length} students into ${classLabel}`,
  })

  return validRows.length
}

export async function updateStudentDetails(
  classId: string,
  studentId: string,
  input: StudentInput,
  adminUid: string,
  adminName: string,
): Promise<void> {
  await updateDoc(
    doc(db, CLASSES_COLLECTION, classId, STUDENTS_SUBCOLLECTION, studentId),
    {
      rollNo: input.rollNo.trim(),
      name: input.name.trim(),
      guardianName: input.guardianName.trim(),
      guardianPhone: input.guardianPhone.trim(),
      updatedAt: serverTimestamp(),
    },
  )

  await logAdminAction({
    action: 'UPDATE_STUDENT',
    actorUid: adminUid,
    actorName: adminName,
    targetType: 'student',
    targetId: studentId,
    details: `Updated student ${input.name.trim()} (Roll ${input.rollNo.trim()})`,
  })
}

export async function toggleStudentActive(
  classId: string,
  student: StudentDoc,
  nextActive: boolean,
  adminUid: string,
  adminName: string,
): Promise<void> {
  if (student.isActive === nextActive) return

  const studentRef = doc(
    db,
    CLASSES_COLLECTION,
    classId,
    STUDENTS_SUBCOLLECTION,
    student.id,
  )
  const classRef = doc(db, CLASSES_COLLECTION, classId)
  const batch = writeBatch(db)

  batch.update(studentRef, {
    isActive: nextActive,
    updatedAt: serverTimestamp(),
  })
  batch.update(classRef, {
    studentCount: increment(nextActive ? 1 : -1),
    updatedAt: serverTimestamp(),
  })

  await batch.commit()
  await logAdminAction({
    action: nextActive ? 'REACTIVATE_STUDENT' : 'DEACTIVATE_STUDENT',
    actorUid: adminUid,
    actorName: adminName,
    targetType: 'student',
    targetId: student.id,
    details: `${nextActive ? 'Reactivated' : 'Deactivated'} ${student.name}`,
  })
}

export async function transferStudentBetweenClasses(params: {
  fromClassId: string
  fromClassLabel: string
  toClassId: string
  toClassLabel: string
  student: StudentDoc
  adminUid: string
  adminName: string
}): Promise<void> {
  const {
    fromClassId,
    fromClassLabel,
    toClassId,
    toClassLabel,
    student,
    adminUid,
    adminName,
  } = params

  if (fromClassId === toClassId) return

  const sourceRef = doc(
    db,
    CLASSES_COLLECTION,
    fromClassId,
    STUDENTS_SUBCOLLECTION,
    student.id,
  )
  const targetRef = doc(
    db,
    CLASSES_COLLECTION,
    toClassId,
    STUDENTS_SUBCOLLECTION,
    student.id,
  )
  const sourceClassRef = doc(db, CLASSES_COLLECTION, fromClassId)
  const targetClassRef = doc(db, CLASSES_COLLECTION, toClassId)

  const batch = writeBatch(db)
  batch.set(targetRef, {
    id: student.id,
    classId: toClassId,
    rollNo: student.rollNo,
    name: student.name,
    guardianName: student.guardianName,
    guardianPhone: student.guardianPhone,
    isActive: student.isActive,
    createdBy: student.createdBy || adminUid,
    createdAt: student.createdAt ?? serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
  batch.delete(sourceRef)

  if (student.isActive) {
    batch.update(sourceClassRef, {
      studentCount: increment(-1),
      updatedAt: serverTimestamp(),
    })
    batch.update(targetClassRef, {
      studentCount: increment(1),
      updatedAt: serverTimestamp(),
    })
  }

  await batch.commit()
  await logAdminAction({
    action: 'TRANSFER_STUDENT',
    actorUid: adminUid,
    actorName: adminName,
    targetType: 'student',
    targetId: student.id,
    details: `Transferred ${student.name} from ${fromClassLabel} to ${toClassLabel}`,
  })
}

export async function deleteStudentFromClass(
  classId: string,
  classLabel: string,
  student: StudentDoc,
  adminUid: string,
  adminName: string,
): Promise<void> {
  const studentRef = doc(
    db,
    CLASSES_COLLECTION,
    classId,
    STUDENTS_SUBCOLLECTION,
    student.id,
  )
  const classRef = doc(db, CLASSES_COLLECTION, classId)
  const batch = writeBatch(db)

  batch.delete(studentRef)
  if (student.isActive) {
    batch.update(classRef, {
      studentCount: increment(-1),
      updatedAt: serverTimestamp(),
    })
  }

  await batch.commit()
  await logAdminAction({
    action: 'DELETE_STUDENT',
    actorUid: adminUid,
    actorName: adminName,
    targetType: 'student',
    targetId: student.id,
    details: `Deleted ${student.name} (Roll ${student.rollNo}) from ${classLabel}`,
  })
}
