import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  Check,
  ChevronDown,
  Plus,
  Search,
  ShieldBan,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { ConfirmDialog } from '../components/common/ConfirmDialog'
import { StatusBadge } from '../components/common/StatusBadge'
import { CreateUserModal } from '../components/modals/CreateUserModal'
import { useAdminAuth } from '../context/useAdminAuth'
import { useAdminData } from '../context/useAdminData'
import {
  approveTeacher,
  createUserAccountByAdmin,
  rejectTeacher,
  setTeacherActiveStatus,
  updateUserRole,
} from '../services/teacherService'
import type { UserProfile, UserRole } from '../types/models'
import { formatTimestamp, getFirebaseErrorMessage } from '../utils/formatters'

type TeacherTab = 'pending' | 'approved' | 'suspended' | 'admins' | 'all'

export function TeachersPage() {
  const { user, adminName } = useAdminAuth()
  const { teachers, admins, classes, isLoading } = useAdminData()
  const [searchParams, setSearchParams] = useSearchParams()

  const paramTab = searchParams.get('tab') as TeacherTab | null
  const [tab, setTab] = useState<TeacherTab>(
    paramTab &&
      ['pending', 'approved', 'suspended', 'admins', 'all'].includes(paramTab)
      ? paramTab
      : 'all',
  )
  const [searchQuery, setSearchQuery] = useState('')
  const [createMenuOpen, setCreateMenuOpen] = useState(false)
  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [createInitialRole, setCreateInitialRole] =
    useState<UserRole>('teacher')
  const [pendingRoleChange, setPendingRoleChange] = useState<{
    target: UserProfile
    nextRole: UserRole
  } | null>(null)
  const [rejectingTeacher, setRejectingTeacher] = useState<UserProfile | null>(
    null,
  )
  const [rejectionReason, setRejectionReason] = useState('')
  const [busyUid, setBusyUid] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const dropdownRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!createMenuOpen) return
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setCreateMenuOpen(false)
      }
    }
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setCreateMenuOpen(false)
    }
    document.addEventListener('mousedown', handleOutsideClick)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [createMenuOpen])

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
    return {
      pending,
      approved,
      suspended,
      admins: admins.length,
      all: teachers.length,
    }
  }, [teachers, admins])

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const sourceList = tab === 'admins' ? admins : teachers

    return sourceList.filter((item) => {
      if (tab === 'pending' && item.approvalStatus !== 'pending') return false
      if (
        tab === 'approved' &&
        !(item.approvalStatus === 'approved' && item.isActive)
      ) {
        return false
      }
      if (
        tab === 'suspended' &&
        (item.approvalStatus === 'pending' ||
          (item.approvalStatus === 'approved' && item.isActive))
      ) {
        return false
      }
      if (!q) return true
      return (
        item.name.toLowerCase().includes(q) ||
        item.email.toLowerCase().includes(q)
      )
    })
  }, [teachers, admins, tab, searchQuery])

  const selectTab = (next: TeacherTab) => {
    setTab(next)
    setSearchParams(next === 'all' ? {} : { tab: next })
  }

  const openCreateUser = (role: UserRole) => {
    setCreateMenuOpen(false)
    setCreateInitialRole(role)
    setCreateModalOpen(true)
  }

  const handleCreateUser = async (payload: {
    name: string
    email: string
    password: string
    role: UserRole
    phone: string
    department: string
  }) => {
    setError(null)
    await createUserAccountByAdmin({
      ...payload,
      adminUid: user?.uid ?? '',
      adminName,
    })
    showToast(
      `Created ${payload.role} account for ${payload.name} (${payload.email}).`,
    )
    selectTab(payload.role === 'admin' ? 'admins' : 'approved')
  }

  const handleConfirmRoleChange = async () => {
    if (!pendingRoleChange) return
    const { target, nextRole } = pendingRoleChange
    setBusyUid(target.uid)
    setError(null)
    try {
      await updateUserRole(target, nextRole, user?.uid ?? '', adminName)
      showToast(
        `Updated ${target.name || target.email} to ${nextRole === 'admin' ? 'Admin' : 'Teacher'}.`,
      )
      setPendingRoleChange(null)
    } catch (err) {
      setError(getFirebaseErrorMessage(err))
    } finally {
      setBusyUid(null)
    }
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
          <h2 className="section-title">Teachers &amp; Admin Accounts</h2>
          <p className="section-subtitle">
            Approve teacher signups, create new teacher or admin accounts, or
            update roles from the panel.
          </p>
        </div>

        <div className="dropdown-wrap" ref={dropdownRef}>
          <div className="split-btn">
            <button
              type="button"
              className="btn btn-primary split-btn-main"
              onClick={() =>
                openCreateUser(tab === 'admins' ? 'admin' : 'teacher')
              }
            >
              <Plus size={16} />
              Create {tab === 'admins' ? 'Admin' : 'Teacher'}
            </button>
            <button
              type="button"
              className="btn btn-primary split-btn-caret"
              aria-haspopup="menu"
              aria-expanded={createMenuOpen}
              aria-label="Choose role to create"
              onClick={() => setCreateMenuOpen((prev) => !prev)}
            >
              <ChevronDown size={16} />
            </button>
          </div>

          {createMenuOpen && (
            <div className="dropdown-menu" role="menu">
              <button
                type="button"
                role="menuitem"
                className="dropdown-item"
                onClick={() => openCreateUser('teacher')}
              >
                <UserPlus size={16} />
                <div>
                  <div style={{ fontWeight: 600 }}>Create Teacher</div>
                  <div className="muted-text" style={{ fontSize: '0.75rem' }}>
                    Approved mobile app account
                  </div>
                </div>
              </button>
              <button
                type="button"
                role="menuitem"
                className="dropdown-item"
                onClick={() => openCreateUser('admin')}
              >
                <ShieldCheck size={16} />
                <div>
                  <div style={{ fontWeight: 600 }}>Create Admin</div>
                  <div className="muted-text" style={{ fontSize: '0.75rem' }}>
                    Web admin panel access
                  </div>
                </div>
              </button>
            </div>
          )}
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
            ['admins', 'Admins', counts.admins],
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
            placeholder="Search users by name or email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="card">
        {isLoading ? (
          <div className="card-body">
            <p className="muted-text" style={{ margin: 0 }}>
              Loading accounts from Firestore...
            </p>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">
              <Users size={24} />
            </div>
            <h3 style={{ margin: 0 }}>No accounts in this category</h3>
            <p className="muted-text" style={{ margin: 0 }}>
              Users created from the admin panel or mobile app appear here in{' '}
              <span className="code-inline">users/</span>.
            </p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Assigned Classes</th>
                  <th>Joined</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((account) => {
                  const assigned = assignedClassesMap.get(account.uid) ?? []
                  const isBusy = busyUid === account.uid
                  const isSelf = account.uid === user?.uid
                  return (
                    <tr key={account.uid}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span style={{ fontWeight: 600 }}>
                            {account.name || 'Unnamed User'}
                          </span>
                          {isSelf && (
                            <StatusBadge tone="info">You</StatusBadge>
                          )}
                        </div>
                        <div className="muted-text" style={{ fontSize: '0.8rem' }}>
                          {account.email}
                        </div>
                      </td>
                      <td>
                        <select
                          className="select select-sm"
                          value={account.role}
                          disabled={isBusy || isSelf}
                          title={
                            isSelf
                              ? 'You cannot change your own role'
                              : 'Change account role'
                          }
                          aria-label={`Role for ${account.name || account.email}`}
                          onChange={(e) => {
                            const nextRole = e.target.value as UserRole
                            if (nextRole !== account.role) {
                              setPendingRoleChange({
                                target: account,
                                nextRole,
                              })
                            }
                          }}
                        >
                          <option value="teacher">Teacher</option>
                          <option value="admin">Admin</option>
                        </select>
                      </td>
                      <td>
                        {account.approvalStatus === 'pending' ? (
                          <StatusBadge tone="warning">Pending</StatusBadge>
                        ) : account.approvalStatus === 'rejected' ? (
                          <StatusBadge tone="danger">Rejected</StatusBadge>
                        ) : account.isActive ? (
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
                      <td>{formatTimestamp(account.createdAt)}</td>
                      <td>
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'flex-end',
                            gap: 6,
                          }}
                        >
                          {account.approvalStatus === 'pending' && (
                            <>
                              <button
                                type="button"
                                className="btn btn-success btn-sm"
                                disabled={isBusy}
                                onClick={() => void handleApprove(account)}
                              >
                                <Check size={14} />
                                Approve
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                disabled={isBusy}
                                onClick={() => {
                                  setRejectingTeacher(account)
                                  setRejectionReason('')
                                }}
                              >
                                <X size={14} />
                                Reject
                              </button>
                            </>
                          )}

                          {account.approvalStatus === 'approved' &&
                            account.isActive && (
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                disabled={isBusy || isSelf}
                                title={
                                  isSelf
                                    ? 'You cannot suspend your own account'
                                    : undefined
                                }
                                onClick={() =>
                                  void handleToggleActive(account, false)
                                }
                              >
                                <ShieldBan size={14} />
                                Suspend
                              </button>
                            )}

                          {(account.approvalStatus === 'rejected' ||
                            (account.approvalStatus === 'approved' &&
                              !account.isActive)) && (
                            <button
                              type="button"
                              className="btn btn-success btn-sm"
                              disabled={isBusy}
                              onClick={() =>
                                void handleToggleActive(account, true)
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

      <CreateUserModal
        open={createModalOpen}
        initialRole={createInitialRole}
        onClose={() => setCreateModalOpen(false)}
        onSubmit={handleCreateUser}
      />

      <ConfirmDialog
        open={Boolean(pendingRoleChange)}
        title="Change User Role"
        message={
          pendingRoleChange
            ? `Change ${pendingRoleChange.target.name || pendingRoleChange.target.email} from "${pendingRoleChange.target.role}" to "${pendingRoleChange.nextRole}"? ${
                pendingRoleChange.nextRole === 'admin'
                  ? 'This grants full access to the Web Admin Panel.'
                  : 'This switches the account back to a Teacher role.'
              }`
            : ''
        }
        confirmLabel="Change Role"
        confirmTone="primary"
        busy={
          pendingRoleChange ? busyUid === pendingRoleChange.target.uid : false
        }
        onCancel={() => setPendingRoleChange(null)}
        onConfirm={() => void handleConfirmRoleChange()}
      />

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
