import { useMemo, useState, type FormEvent } from 'react'
import { Check, Search, ShieldBan, UserCheck, Users, X } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { StatusBadge } from '../components/common/StatusBadge'
import { useAdminAuth } from '../context/useAdminAuth'
import { useAdminData } from '../context/useAdminData'
import {
  approveTeacher,
  rejectTeacher,
  setTeacherActiveStatus,
} from '../services/teacherService'
import type { UserProfile } from '../types/models'
import { formatTimestamp, getFirebaseErrorMessage } from '../utils/formatters'

type TeacherTab = 'pending' | 'approved' | 'suspended' | 'all'

export function TeachersPage() {
  const { user, adminName } = useAdminAuth()
  const { teachers, classes, isLoading } = useAdminData()
  const [searchParams, setSearchParams] = useSearchParams()

  const paramTab = searchParams.get('tab') as TeacherTab | null
  const [tab, setTab] = useState<TeacherTab>(
    paramTab && ['pending', 'approved', 'suspended', 'all'].includes(paramTab)
      ? paramTab
      : 'all',
  )
  const [searchQuery, setSearchQuery] = useState('')
  const [rejectingTeacher, setRejectingTeacher] = useState<UserProfile | null>(
    null,
  )
  const [rejectionReason, setRejectionReason] = useState('')
  const [busyUid, setBusyUid] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const showToast = (msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast(null), 4000)
  }

  const assignedClassesMap = useMemo(() => {
    const map = new Map<string, string[]>()
    for (const cls of classes) {
      if (cls.isArchived || !cls.teacherId) continue
      const list = map.get(cls.teacherId) ?? []
      list.push(`${cls.name} · ${cls.subject}`)
      map.set(cls.teacherId, list)
    }
    return map
  }, [classes])

  const counts = useMemo(() => {
    let pending = 0
    let approved = 0
    let suspended = 0
    for (const t of teachers) {
      if (t.approvalStatus === 'pending') pending += 1
      else if (t.approvalStatus === 'approved' && t.isActive) approved += 1
      else suspended += 1
    }
    return { pending, approved, suspended, all: teachers.length }
  }, [teachers])

  const filteredTeachers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return teachers.filter((t) => {
      if (tab === 'pending' && t.approvalStatus !== 'pending') return false
      if (
        tab === 'approved' &&
        !(t.approvalStatus === 'approved' && t.isActive)
      ) {
        return false
      }
      if (
        tab === 'suspended' &&
        (t.approvalStatus === 'pending' ||
          (t.approvalStatus === 'approved' && t.isActive))
      ) {
        return false
      }
      if (!q) return true
      return (
        t.name.toLowerCase().includes(q) || t.email.toLowerCase().includes(q)
      )
    })
  }, [teachers, tab, searchQuery])

  const selectTab = (next: TeacherTab) => {
    setTab(next)
    setSearchParams(next === 'all' ? {} : { tab: next })
  }

  const handleApprove = async (teacher: UserProfile) => {
    setBusyUid(teacher.uid)
    setError(null)
    try {
      await approveTeacher(teacher, user?.uid ?? '', adminName)
      showToast(`Approved ${teacher.name || teacher.email}.`)
    } catch (err) {
      setError(getFirebaseErrorMessage(err))
    } finally {
      setBusyUid(null)
    }
  }

  const handleToggleActive = async (
    teacher: UserProfile,
    nextActive: boolean,
  ) => {
    setBusyUid(teacher.uid)
    setError(null)
    try {
      await setTeacherActiveStatus(
        teacher,
        nextActive,
        user?.uid ?? '',
        adminName,
      )
      showToast(
        `${nextActive ? 'Reactivated' : 'Suspended'} ${teacher.name || teacher.email}.`,
      )
    } catch (err) {
      setError(getFirebaseErrorMessage(err))
    } finally {
      setBusyUid(null)
    }
  }

  const handleConfirmReject = async (event: FormEvent) => {
    event.preventDefault()
    if (!rejectingTeacher) return
    setBusyUid(rejectingTeacher.uid)
    setError(null)
    try {
      await rejectTeacher(
        rejectingTeacher,
        rejectionReason,
        user?.uid ?? '',
        adminName,
      )
      showToast(`Rejected ${rejectingTeacher.name || rejectingTeacher.email}.`)
      setRejectingTeacher(null)
      setRejectionReason('')
    } catch (err) {
      setError(getFirebaseErrorMessage(err))
    } finally {
      setBusyUid(null)
    }
  }

  return (
    <>
      <div className="section-header">
        <div>
          <h2 className="section-title">Teachers Management</h2>
          <p className="section-subtitle">
            Approve new teacher signups from the mobile app, suspend access, or
            inspect assigned classes.
          </p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="tabs-bar" role="tablist">
        {(
          [
            ['all', 'All Teachers', counts.all],
            ['pending', 'Pending Approval', counts.pending],
            ['approved', 'Approved (Active)', counts.approved],
            ['suspended', 'Suspended / Rejected', counts.suspended],
          ] as const
        ).map(([key, label, count]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            className={`class-tab ${tab === key ? 'active' : ''}`}
            onClick={() => selectTab(key)}
          >
            {label}
            <span className="class-tab-count">{count}</span>
          </button>
        ))}
      </div>

      <div className="toolbar">
        <div className="search-box">
          <Search size={16} className="search-icon" />
          <input
            className="input search-input"
            placeholder="Search teachers by name or email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="card">
        {isLoading ? (
          <div className="card-body">
            <p className="muted-text" style={{ margin: 0 }}>
              Loading teachers from Firestore...
            </p>
          </div>
        ) : filteredTeachers.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">
              <Users size={24} />
            </div>
            <h3 style={{ margin: 0 }}>No teachers in this category</h3>
            <p className="muted-text" style={{ margin: 0 }}>
              Teachers who register on the mobile app appear here in{' '}
              <span className="code-inline">users/</span>.
            </p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Teacher</th>
                  <th>Status</th>
                  <th>Assigned Classes</th>
                  <th>Joined</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredTeachers.map((teacher) => {
                  const assigned = assignedClassesMap.get(teacher.uid) ?? []
                  const isBusy = busyUid === teacher.uid
                  return (
                    <tr key={teacher.uid}>
                      <td>
                        <div style={{ fontWeight: 600 }}>
                          {teacher.name || 'Unnamed Teacher'}
                        </div>
                        <div className="muted-text" style={{ fontSize: '0.8rem' }}>
                          {teacher.email}
                        </div>
                      </td>
                      <td>
                        {teacher.approvalStatus === 'pending' ? (
                          <StatusBadge tone="warning">Pending</StatusBadge>
                        ) : teacher.approvalStatus === 'rejected' ? (
                          <StatusBadge tone="danger">Rejected</StatusBadge>
                        ) : teacher.isActive ? (
                          <StatusBadge tone="success">Approved</StatusBadge>
                        ) : (
                          <StatusBadge tone="neutral">Suspended</StatusBadge>
                        )}
                      </td>
                      <td>
                        {assigned.length === 0 ? (
                          <span className="muted-text">None</span>
                        ) : (
                          <div className="chip-grid">
                            {assigned.map((label) => (
                              <span key={label} className="badge badge-info">
                                {label}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td>{formatTimestamp(teacher.createdAt)}</td>
                      <td>
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'flex-end',
                            gap: 6,
                          }}
                        >
                          {teacher.approvalStatus === 'pending' && (
                            <>
                              <button
                                type="button"
                                className="btn btn-success btn-sm"
                                disabled={isBusy}
                                onClick={() => void handleApprove(teacher)}
                              >
                                <Check size={14} />
                                Approve
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                disabled={isBusy}
                                onClick={() => {
                                  setRejectingTeacher(teacher)
                                  setRejectionReason('')
                                }}
                              >
                                <X size={14} />
                                Reject
                              </button>
                            </>
                          )}

                          {teacher.approvalStatus === 'approved' &&
                            teacher.isActive && (
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                disabled={isBusy}
                                onClick={() =>
                                  void handleToggleActive(teacher, false)
                                }
                              >
                                <ShieldBan size={14} />
                                Suspend
                              </button>
                            )}

                          {(teacher.approvalStatus === 'rejected' ||
                            (teacher.approvalStatus === 'approved' &&
                              !teacher.isActive)) && (
                            <button
                              type="button"
                              className="btn btn-success btn-sm"
                              disabled={isBusy}
                              onClick={() =>
                                void handleToggleActive(teacher, true)
                              }
                            >
                              <UserCheck size={14} />
                              Reactivate
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {rejectingTeacher && (
        <div className="modal-overlay" role="dialog" aria-modal="true">
          <div className="modal-card" style={{ maxWidth: 460 }}>
            <div className="modal-header">
              <h3 className="modal-title">Reject Teacher Account</h3>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setRejectingTeacher(null)}
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={(e) => void handleConfirmReject(e)}>
              <div className="modal-body">
                <p style={{ margin: 0 }}>
                  Reject access for{' '}
                  <strong>
                    {rejectingTeacher.name || rejectingTeacher.email}
                  </strong>
                  ?
                </p>
                <div className="field">
                  <label className="field-label" htmlFor="rejection-reason">
                    Reason (Optional)
                  </label>
                  <input
                    id="rejection-reason"
                    className="input"
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    placeholder="e.g. Unrecognized staff email"
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setRejectingTeacher(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-danger"
                  disabled={busyUid === rejectingTeacher.uid}
                >
                  Confirm Rejection
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {toast && <div className="toast">{toast}</div>}
    </>
  )
}
