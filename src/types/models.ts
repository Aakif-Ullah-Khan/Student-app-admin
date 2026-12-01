import type { Timestamp } from 'firebase/firestore'

export type UserRole = 'teacher' | 'admin'
export type ApprovalStatus = 'pending' | 'approved' | 'rejected'
export type AttendanceStatus = 'present' | 'absent' | 'late'

export interface UserProfile {
  uid: string
  name: string
  email: string
  role: UserRole
  approvalStatus: ApprovalStatus
  isActive: boolean
  rejectionReason?: string
  approvedBy?: string | null
  approvedAt?: Timestamp | null
  phone?: string
  department?: string
  createdAt: Timestamp | null
  updatedAt: Timestamp | null
}

export interface ClassDoc {
  id: string
  name: string
  subject: string
  section: string
  room: string
  time: string
  teacherId: string | null
  teacherName: string
  studentCount: number
  isArchived: boolean
  createdBy: string
  createdAt: Timestamp | null
  updatedAt: Timestamp | null
}

export interface ClassSubjectDraft {
  subject: string
  room: string
  time: string
  teacherId: string | null
  teacherName: string
}

export interface StudentDoc {
  id: string
  classId: string
  rollNo: string
  name: string
  guardianName: string
  guardianPhone: string
  isActive: boolean
  createdBy: string
  createdAt: Timestamp | null
  updatedAt: Timestamp | null
}

export interface AttendanceSummary {
  present: number
  absent: number
  late: number
  total: number
}

export interface AttendanceDoc {
  id: string
  date: string
  classId: string
  className: string
  subject: string
  teacherId: string
  markedByUid: string
  markedByName: string
  isLocked: boolean
  summary: AttendanceSummary
  records: Record<string, AttendanceStatus>
  createdAt: Timestamp | null
  updatedAt: Timestamp | null
}

export interface AppAnnouncement {
  enabled: boolean
  title: string
  message: string
}

export interface AppControlSettings {
  allowSignup: boolean
  enableLateStatus: boolean
  attendanceLockHours: number
  lowAttendanceThreshold: number
  announcement: AppAnnouncement
  updatedBy?: string
  updatedAt?: Timestamp | null
}

export interface AuditLogDoc {
  id: string
  action: string
  actorUid: string
  actorName: string
  targetType: string
  targetId: string
  details: string
  createdAt: Timestamp | null
}
