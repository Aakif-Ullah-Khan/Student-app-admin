import { useEffect, useMemo, useState } from 'react'
import {
  ArrowRight,
  BookOpen,
  CalendarCheck2,
  GraduationCap,
  Layers,
  Plus,
  UserCheck,
  UserPlus,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { StatusBadge } from '../components/common/StatusBadge'
import { ClassBatchModal } from '../components/modals/ClassBatchModal'
import { useAdminAuth } from '../context/useAdminAuth'
import { useAdminData } from '../context/useAdminData'
import { subscribeAttendanceByDate } from '../services/attendanceService'
import { createClassSubjectsBatch } from '../services/classService'
import type { AttendanceDoc, ClassSubjectDraft } from '../types/models'
import { compareNatural, getTodayDateKey } from '../utils/formatters'

export function DashboardPage() {
  const { user, adminName } = useAdminAuth()
  const { classes, approvedTeachers, pendingTeachers, isLoading } =
    useAdminData()
  const todayKey = getTodayDateKey()
  const [todayAttendance, setTodayAttendance] = useState<AttendanceDoc[]>([])
  const [createOpen, setCreateOpen] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    const unsub = subscribeAttendanceByDate(
      todayKey,
      (sessions) => setTodayAttendance(sessions),
      () => {},
    )
    return () => unsub()
  }, [todayKey])

  const activeClasses = useMemo(
    () => classes.filter((item) => !item.isArchived),
    [classes],
  )

  const classTabSummary = useMemo(() => {
    const map = new Map<string, { subjects: string[]; students: number }>()
    for (const item of activeClasses) {
      const entry = map.get(item.name) ?? { subjects: [], students: 0 }
      entry.subjects.push(item.subject)
      entry.students += item.studentCount
      map.set(item.name, entry)
    }
    return Array.from(map.entries()).sort(([a], [b]) => compareNatural(a, b))
  }, [activeClasses])

  const totalStudents = useMemo(
    () => activeClasses.reduce((sum, item) => sum + item.studentCount, 0),
    [activeClasses],
  )

  const markedMap = useMemo(
    () => new Map(todayAttendance.map((s) => [s.classId, s])),
    [todayAttendance],
  )

  const markedCount = activeClasses.filter((c) => markedMap.has(c.id)).length

  const handleBatchCreate = async (payload: {
    className: string
    section: string
    subjects: ClassSubjectDraft[]
  }) => {
    const result = await createClassSubjectsBatch({
      ...payload,
      existingClasses: classes,
      adminUid: user?.uid ?? '',
      adminName,
    })
    setToast(
      `Created ${result.createdCount} class ${result.createdCount === 1 ? 'entry' : 'entries'} in Firestore.`,
    )
    window.setTimeout(() => setToast(null), 4000)
  }

  return (
    <>
      {pendingTeachers.length > 0 && (
        <div className="alert alert-warning" style={{ alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <UserPlus size={18} />
            <span>
              <strong>{pendingTeachers.length}</strong> teacher{' '}
              {pendingTeachers.length === 1 ? 'account is' : 'accounts are'}{' '}
              awaiting approval.
            </span>
          </div>
          <Link to="/teachers?tab=pending" className="btn btn-sm btn-primary">
            Review Queue
          </Link>
        </div>
      )}

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-head">
            <span className="kpi-label">Class Tabs</span>
            <div
              className="kpi-icon"
              style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}
            >
              <Layers size={18} />
            </div>
          </div>
          <div className="kpi-value">{classTabSummary.length}</div>
          <span className="muted-text">
            {activeClasses.length} active subject sessions
          </span>
        </div>

        <div className="kpi-card">
          <div className="kpi-head">
            <span className="kpi-label">Enrolled Students</span>
            <div
              className="kpi-icon"
              style={{ background: 'var(--emerald-bg)', color: 'var(--emerald-text)' }}
            >
              <GraduationCap size={18} />
            </div>
          </div>
          <div className="kpi-value">{totalStudents}</div>
          <span className="muted-text">Across all active classes</span>
        </div>

        <div className="kpi-card">
          <div className="kpi-head">
            <span className="kpi-label">Approved Teachers</span>
            <div
              className="kpi-icon"
              style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}
            >
              <UserCheck size={18} />
            </div>
          </div>
          <div className="kpi-value">{approvedTeachers.length}</div>
          <span className="muted-text">
            {pendingTeachers.length} pending approval
          </span>
        </div>

        <div className="kpi-card">
          <div className="kpi-head">
            <span className="kpi-label">Today&apos;s Roll Calls</span>
            <div
              className="kpi-icon"
              style={{ background: 'var(--amber-bg)', color: 'var(--amber-text)' }}
            >
              <CalendarCheck2 size={18} />
            </div>
          </div>
          <div className="kpi-value">
            {markedCount}/{activeClasses.length}
          </div>
          <span className="muted-text">Date: {todayKey}</span>
        </div>
      </div>

      <div className="card">
        <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="section-header">
            <div>
              <h2 className="section-title">Class Tabs Overview</h2>
              <p className="section-subtitle">
                Each class tab organizes subjects synced to Firestore{' '}
                <span className="code-inline">classes/</span>.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setCreateOpen(true)}
              >
                <Plus size={16} />
                Create Class Tab
              </button>
              <Link to="/classes" className="btn btn-secondary">
                Open Class Manager
                <ArrowRight size={15} />
              </Link>
            </div>
          </div>

          {isLoading ? (
            <p className="muted-text">Loading classes from Firestore...</p>
          ) : classTabSummary.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">
                <BookOpen size={24} />
              </div>
              <h3 style={{ margin: 0 }}>No class tabs created yet</h3>
              <p className="muted-text" style={{ maxWidth: 440, margin: 0 }}>
                Create your first class tab (e.g., <strong>Class 1</strong> with{' '}
                <strong>Physics</strong> and <strong>Urdu</strong>) to save it in
                Cloud Firestore.
              </p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setCreateOpen(true)}
              >
                <Plus size={16} />
                Create First Class Tab
              </button>
            </div>
          ) : (
            <div className="class-grid">
              {classTabSummary.map(([tabName, info]) => (
                <Link
                  key={tabName}
                  to={`/classes?tab=${encodeURIComponent(tabName)}`}
                  className="class-card"
                >
                  <div className="class-card-top">
                    <span className="subject-pill">
                      {info.subjects.length}{' '}
                      {info.subjects.length === 1 ? 'Subject' : 'Subjects'}
                    </span>
                    <StatusBadge tone="info">
                      {info.students} Students
                    </StatusBadge>
                  </div>
                  <h3 className="class-card-title">{tabName}</h3>
                  <div className="chip-grid">
                    {info.subjects.map((subject) => (
                      <span key={subject} className="badge badge-neutral">
                        {subject}
                      </span>
                    ))}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="card">
        <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="section-header">
            <div>
              <h2 className="section-title">Today&apos;s Attendance Status</h2>
              <p className="section-subtitle">{todayKey}</p>
            </div>
            <Link to="/attendance" className="btn btn-secondary btn-sm">
              Full Attendance Monitor
            </Link>
          </div>

          {activeClasses.length === 0 ? (
            <p className="muted-text">No active classes to track today.</p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Class</th>
                    <th>Subject</th>
                    <th>Teacher</th>
                    <th>Status</th>
                    <th>Present / Absent / Late</th>
                  </tr>
                </thead>
                <tbody>
                  {activeClasses.map((cls) => {
                    const session = markedMap.get(cls.id)
                    return (
                      <tr key={cls.id}>
                        <td>
                          <strong>{cls.name}</strong>
                          {cls.section ? ` (${cls.section})` : ''}
                        </td>
                        <td>{cls.subject}</td>
                        <td>
                          {cls.teacherName || (
                            <span className="muted-text">Unassigned</span>
                          )}
                        </td>
                        <td>
                          {session ? (
                            <StatusBadge tone="success">Marked</StatusBadge>
                          ) : (
                            <StatusBadge tone="warning">Pending</StatusBadge>
                          )}
                        </td>
                        <td>
                          {session
                            ? `${session.summary.present} P / ${session.summary.absent} A / ${session.summary.late} L`
                            : '—'}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <ClassBatchModal
        open={createOpen}
        existingClasses={classes}
        approvedTeachers={approvedTeachers}
        onClose={() => setCreateOpen(false)}
        onSubmit={handleBatchCreate}
      />

      {toast && <div className="toast">{toast}</div>}
    </>
  )
}
