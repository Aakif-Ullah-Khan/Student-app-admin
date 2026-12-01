import { useEffect, useMemo, useState } from 'react'
import {
  CalendarCheck2,
  ChevronDown,
  ChevronUp,
  Download,
  Lock,
  Unlock,
} from 'lucide-react'
import { StatusBadge } from '../components/common/StatusBadge'
import { useAdminAuth } from '../context/useAdminAuth'
import { useAdminData } from '../context/useAdminData'
import {
  overrideAttendanceStatus,
  setAttendanceLock,
  subscribeAttendanceByDate,
} from '../services/attendanceService'
import { subscribeClassStudents } from '../services/studentService'
import type {
  AttendanceDoc,
  AttendanceStatus,
  StudentDoc,
} from '../types/models'
import {
  downloadCsv,
  getFirebaseErrorMessage,
  getTodayDateKey,
} from '../utils/formatters'

const STATUS_OPTIONS: AttendanceStatus[] = ['present', 'absent', 'late']

function SessionStudentBreakdown({
  session,
  onOverride,
}: {
  session: AttendanceDoc
  onOverride: (
    session: AttendanceDoc,
    studentId: string,
    status: AttendanceStatus,
  ) => Promise<void>
}) {
  const [studentsState, setStudentsState] = useState<{
    classId: string
    items: StudentDoc[]
  }>({ classId: '', items: [] })
  const [updatingId, setUpdatingId] = useState<string | null>(null)

  useEffect(() => {
    const unsub = subscribeClassStudents(
      session.classId,
      (items) => setStudentsState({ classId: session.classId, items }),
      () => setStudentsState({ classId: session.classId, items: [] }),
    )
    return () => unsub()
  }, [session.classId])

  const loading = studentsState.classId !== session.classId
  const students = loading ? [] : studentsState.items

  if (loading) {
    return <p className="muted-text">Loading class roster...</p>
  }

  if (students.length === 0) {
    return (
      <p className="muted-text">
        No student documents found under{' '}
        <span className="code-inline">classes/{session.classId}/students</span>.
      </p>
    )
  }

  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th>Roll No</th>
            <th>Student</th>
            <th>Recorded Status</th>
            <th style={{ textAlign: 'right' }}>Admin Override</th>
          </tr>
        </thead>
        <tbody>
          {students.map((student) => {
            const currentStatus = session.records[student.id]
            return (
              <tr key={student.id}>
                <td>
                  <strong>{student.rollNo}</strong>
                </td>
                <td>{student.name}</td>
                <td>
                  {currentStatus === 'present' && (
                    <StatusBadge tone="success">Present</StatusBadge>
                  )}
                  {currentStatus === 'absent' && (
                    <StatusBadge tone="danger">Absent</StatusBadge>
                  )}
                  {currentStatus === 'late' && (
                    <StatusBadge tone="warning">Late</StatusBadge>
                  )}
                  {!currentStatus && (
                    <StatusBadge tone="neutral">Unmarked</StatusBadge>
                  )}
                </td>
                <td>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'flex-end',
                      gap: 6,
                    }}
                  >
                    {STATUS_OPTIONS.map((option) => (
                      <button
                        key={option}
                        type="button"
                        disabled={updatingId === student.id}
                        className={`btn btn-sm ${
                          currentStatus === option
                            ? 'btn-primary'
                            : 'btn-secondary'
                        }`}
                        onClick={async () => {
                          setUpdatingId(student.id)
                          try {
                            await onOverride(session, student.id, option)
                          } finally {
                            setUpdatingId(null)
                          }
                        }}
                      >
                        {option.charAt(0).toUpperCase() + option.slice(1)}
                      </button>
                    ))}
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export function AttendancePage() {
  const { user, adminName } = useAdminAuth()
  const { classes, teachers } = useAdminData()

  const [selectedDate, setSelectedDate] = useState(getTodayDateKey())
  const [classFilter, setClassFilter] = useState('')
  const [teacherFilter, setTeacherFilter] = useState('')
  const [sessionsState, setSessionsState] = useState<{
    date: string
    items: AttendanceDoc[]
  }>({ date: '', items: [] })
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(
    null,
  )
  const [error, setError] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const showToast = (msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast(null), 3500)
  }

  useEffect(() => {
    const unsub = subscribeAttendanceByDate(
      selectedDate,
      (items) => {
        setSessionsState({ date: selectedDate, items })
        setError(null)
      },
      (err) => {
        setError(getFirebaseErrorMessage(err))
        setSessionsState({ date: selectedDate, items: [] })
      },
    )
    return () => unsub()
  }, [selectedDate])

  const loading = sessionsState.date !== selectedDate
  const sessions = useMemo(
    () => (loading ? [] : sessionsState.items),
    [loading, sessionsState.items],
  )

  const activeClasses = useMemo(
    () => classes.filter((c) => !c.isArchived),
    [classes],
  )

  const sessionMap = useMemo(
    () => new Map(sessions.map((s) => [s.classId, s])),
    [sessions],
  )

  const filteredClasses = useMemo(() => {
    return activeClasses.filter((cls) => {
      if (classFilter && cls.id !== classFilter) return false
      if (teacherFilter && cls.teacherId !== teacherFilter) return false
      return true
    })
  }, [activeClasses, classFilter, teacherFilter])

  const handleToggleLock = async (session: AttendanceDoc) => {
    try {
      await setAttendanceLock(
        session,
        !session.isLocked,
        user?.uid ?? '',
        adminName,
      )
      showToast(
        `${session.isLocked ? 'Unlocked' : 'Locked'} ${session.className} · ${session.subject}.`,
      )
    } catch (err) {
      setError(getFirebaseErrorMessage(err))
    }
  }

  const handleOverride = async (
    session: AttendanceDoc,
    studentId: string,
    status: AttendanceStatus,
  ) => {
    try {
      await overrideAttendanceStatus(
        session,
        studentId,
        status,
        user?.uid ?? '',
        adminName,
      )
      showToast('Updated student attendance record.')
    } catch (err) {
      setError(getFirebaseErrorMessage(err))
    }
  }

  const handleExportCsv = () => {
    downloadCsv(`attendance-${selectedDate}.csv`, [
      [
        'Date',
        'Class',
        'Subject',
        'Teacher',
        'Status',
        'Present',
        'Absent',
        'Late',
        'Total',
        'Locked',
      ],
      ...filteredClasses.map((cls) => {
        const session = sessionMap.get(cls.id)
        return [
          selectedDate,
          cls.name,
          cls.subject,
          cls.teacherName || 'Unassigned',
          session ? 'Marked' : 'Pending',
          String(session?.summary.present ?? 0),
          String(session?.summary.absent ?? 0),
          String(session?.summary.late ?? 0),
          String(session?.summary.total ?? cls.studentCount),
          session?.isLocked ? 'Yes' : 'No',
        ]
      }),
    ])
  }

  return (
    <>
      <div className="section-header">
        <div>
          <h2 className="section-title">Attendance Monitor &amp; Overrides</h2>
          <p className="section-subtitle">
            Inspect daily roll calls from{' '}
            <span className="code-inline">attendance/</span>, lock/unlock
            sessions, or override records.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          onClick={handleExportCsv}
          disabled={filteredClasses.length === 0}
        >
          <Download size={15} />
          Export CSV
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        <div className="card-body">
          <div className="form-grid-3">
            <div className="field">
              <label className="field-label" htmlFor="att-date">
                Date
              </label>
              <input
                id="att-date"
                type="date"
                className="input"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="att-class">
                Filter by Class Subject
              </label>
              <select
                id="att-class"
                className="select"
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
              >
                <option value="">All Classes</option>
                {activeClasses.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name} · {cls.subject}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="att-teacher">
                Filter by Teacher
              </label>
              <select
                id="att-teacher"
                className="select"
                value={teacherFilter}
                onChange={(e) => setTeacherFilter(e.target.value)}
              >
                <option value="">All Teachers</option>
                {teachers.map((t) => (
                  <option key={t.uid} value={t.uid}>
                    {t.name || t.email}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="card">
          <div className="card-body">
            <p className="muted-text" style={{ margin: 0 }}>
              Loading attendance for {selectedDate}...
            </p>
          </div>
        </div>
      ) : filteredClasses.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <div className="empty-icon">
              <CalendarCheck2 size={24} />
            </div>
            <h3 style={{ margin: 0 }}>No matching classes</h3>
            <p className="muted-text" style={{ margin: 0 }}>
              Create classes or clear filters to monitor attendance.
            </p>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {filteredClasses.map((cls) => {
            const session = sessionMap.get(cls.id)
            const isExpanded = session && expandedSessionId === session.id
            return (
              <div key={cls.id} className="card">
                <div
                  className="card-body"
                  style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
                >
                  <div className="section-header">
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <strong>
                          {cls.name} · {cls.subject}
                        </strong>
                        {session ? (
                          <StatusBadge tone="success">Marked</StatusBadge>
                        ) : (
                          <StatusBadge tone="warning">Pending</StatusBadge>
                        )}
                        {session?.isLocked && (
                          <StatusBadge tone="neutral">Locked</StatusBadge>
                        )}
                      </div>
                      <div className="muted-text" style={{ fontSize: '0.82rem' }}>
                        Teacher: {cls.teacherName || 'Unassigned'} · Enrolled:{' '}
                        {cls.studentCount}
                      </div>
                    </div>

                    {session && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <StatusBadge tone="success">
                          {session.summary.present} Present
                        </StatusBadge>
                        <StatusBadge tone="danger">
                          {session.summary.absent} Absent
                        </StatusBadge>
                        <StatusBadge tone="warning">
                          {session.summary.late} Late
                        </StatusBadge>

                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => void handleToggleLock(session)}
                        >
                          {session.isLocked ? (
                            <>
                              <Unlock size={14} /> Unlock
                            </>
                          ) : (
                            <>
                              <Lock size={14} /> Lock
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          className="btn btn-soft btn-sm"
                          onClick={() =>
                            setExpandedSessionId(isExpanded ? null : session.id)
                          }
                        >
                          {isExpanded ? (
                            <>
                              Hide Students <ChevronUp size={14} />
                            </>
                          ) : (
                            <>
                              Inspect / Override <ChevronDown size={14} />
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>

                  {isExpanded && session && (
                    <SessionStudentBreakdown
                      session={session}
                      onOverride={handleOverride}
                    />
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {toast && <div className="toast">{toast}</div>}
    </>
  )
}
