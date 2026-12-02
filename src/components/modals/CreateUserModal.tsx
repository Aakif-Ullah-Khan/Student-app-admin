import { useState, type FormEvent } from 'react'
import { Eye, EyeOff, ShieldCheck, UserPlus, X } from 'lucide-react'
import type { UserRole } from '../../types/models'
import { getFirebaseErrorMessage } from '../../utils/formatters'

interface CreateUserModalProps {
  open: boolean
  initialRole?: UserRole
  onClose: () => void
  onSubmit: (payload: {
    name: string
    email: string
    password: string
    role: UserRole
    phone: string
    department: string
  }) => Promise<void>
}

function CreateUserModalForm({
  initialRole = 'teacher',
  onClose,
  onSubmit,
}: Omit<CreateUserModalProps, 'open'>) {
  const [role, setRole] = useState<UserRole>(initialRole)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [phone, setPhone] = useState('')
  const [department, setDepartment] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)

    if (!name.trim() || !email.trim() || !password) {
      setError('Full name, email address, and password are required.')
      return
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }

    setSubmitting(true)
    try {
      await onSubmit({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
        role,
        phone: phone.trim(),
        department: department.trim(),
      })
      onClose()
    } catch (err) {
      setError(getFirebaseErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true">
      <div className="modal-card" style={{ maxWidth: 520 }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              className="kpi-icon"
              style={{
                background: 'var(--primary-soft)',
                color: 'var(--primary)',
              }}
            >
              {role === 'admin' ? (
                <ShieldCheck size={18} />
              ) : (
                <UserPlus size={18} />
              )}
            </div>
            <div>
              <h3 className="modal-title">
                Create {role === 'admin' ? 'Admin' : 'Teacher'} Account
              </h3>
              <p className="section-subtitle">
                Creates Firebase Auth login + approved{' '}
                <span className="code-inline">users/</span> profile without
                signing you out.
              </p>
            </div>
          </div>

          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)}>
          <div className="modal-body">
            {error && <div className="alert alert-error">{error}</div>}

            <div className="field">
              <label className="field-label" htmlFor="create-user-role">
                Account Role
              </label>
              <select
                id="create-user-role"
                className="select"
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
              >
                <option value="teacher">Teacher (Mobile App Access)</option>
                <option value="admin">Admin (Web Admin Panel Access)</option>
              </select>
            </div>

            <div
              className={`alert ${role === 'admin' ? 'alert-warning' : 'alert-info'}`}
              style={{ fontSize: '0.83rem' }}
            >
              {role === 'admin'
                ? 'Admins can log into this Web Admin Panel, manage classes/students, approve teachers, and create other accounts.'
                : 'Teachers created here are immediately approved and active so you can assign classes to them right away.'}
            </div>

            <div className="form-grid-2">
              <div className="field">
                <label className="field-label" htmlFor="create-user-name">
                  Full Name
                </label>
                <input
                  id="create-user-name"
                  className="input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Ayesha Khan"
                  required
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="create-user-email">
                  Email Address
                </label>
                <input
                  id="create-user-email"
                  type="email"
                  className="input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g. ayesha@school.edu"
                  autoComplete="off"
                  required
                />
              </div>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="create-user-password">
                Initial Password
              </label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  id="create-user-password"
                  type={showPassword ? 'text' : 'password'}
                  className="input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  autoComplete="new-password"
                  required
                />
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="form-grid-2">
              <div className="field">
                <label className="field-label" htmlFor="create-user-phone">
                  Phone (Optional)
                </label>
                <input
                  id="create-user-phone"
                  className="input"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. +92 300 1234567"
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="create-user-department">
                  Department (Optional)
                </label>
                <input
                  id="create-user-department"
                  className="input"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="e.g. Science"
                />
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
            >
              {submitting
                ? 'Creating Account...'
                : `Create ${role === 'admin' ? 'Admin' : 'Teacher'}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export function CreateUserModal(props: CreateUserModalProps) {
  if (!props.open) return null
  return (
    <CreateUserModalForm
      key={props.initialRole ?? 'teacher'}
      initialRole={props.initialRole}
      onClose={props.onClose}
      onSubmit={props.onSubmit}
    />
  )
}
