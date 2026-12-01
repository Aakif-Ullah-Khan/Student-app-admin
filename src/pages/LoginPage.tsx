import { useState, type FormEvent } from 'react'
import { GraduationCap, KeyRound, ShieldAlert } from 'lucide-react'
import { Navigate } from 'react-router-dom'
import { useAdminAuth } from '../context/useAdminAuth'
import { getFirebaseErrorMessage } from '../utils/formatters'

export function LoginPage() {
  const { isAdmin, isLoading, authError, signIn, sendResetEmail, clearAuthError } =
    useAdminAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [resetMode, setResetMode] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  if (isLoading) {
    return (
      <div className="fullpage-center">
        <div className="spinner" aria-label="Loading session" />
        <p className="muted-text">Checking Firebase session...</p>
      </div>
    )
  }

  if (isAdmin) {
    return <Navigate to="/dashboard" replace />
  }

  const displayError = localError || authError

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setLocalError(null)
    setNotice(null)
    clearAuthError()

    if (!email.trim()) {
      setLocalError('Please enter your administrator email address.')
      return
    }

    if (!resetMode && !password) {
      setLocalError('Please enter your password.')
      return
    }

    setSubmitting(true)
    try {
      if (resetMode) {
        await sendResetEmail(email)
        setNotice('Password reset link sent. Check your inbox.')
        setResetMode(false)
      } else {
        await signIn(email, password)
      }
    } catch (err) {
      setLocalError(getFirebaseErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-header">
          <div className="login-logo">
            <GraduationCap size={26} />
          </div>
          <h1 style={{ margin: '6px 0 0', fontSize: '1.45rem' }}>
            Admin Control Panel
          </h1>
          <p className="muted-text" style={{ margin: 0 }}>
            Student Attendance · Firebase{' '}
            <span className="code-inline">
              {import.meta.env.VITE_FIREBASE_PROJECT_ID}
            </span>
          </p>
        </div>

        {displayError && (
          <div className="alert alert-error" role="alert">
            <ShieldAlert size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{displayError}</span>
          </div>
        )}

        {notice && (
          <div className="alert alert-success" role="status">
            <span>{notice}</span>
          </div>
        )}

        <form
          onSubmit={(e) => void handleSubmit(e)}
          style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          <div className="field">
            <label className="field-label" htmlFor="admin-email">
              Administrator Email
            </label>
            <input
              id="admin-email"
              type="email"
              className="input"
              placeholder="admin@school.edu"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                if (localError) setLocalError(null)
              }}
              autoComplete="email"
              required
            />
          </div>

          {!resetMode && (
            <div className="field">
              <label className="field-label" htmlFor="admin-password">
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                className="input"
                placeholder="Enter password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value)
                  if (localError) setLocalError(null)
                }}
                autoComplete="current-password"
                required
              />
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary"
            disabled={submitting}
            style={{ width: '100%', padding: '11px 16px' }}
          >
            <KeyRound size={16} />
            {submitting
              ? 'Please wait...'
              : resetMode
                ? 'Send Password Reset Email'
                : 'Sign In as Admin'}
          </button>
        </form>

        <div style={{ textAlign: 'center' }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              setResetMode((prev) => !prev)
              setLocalError(null)
              setNotice(null)
            }}
          >
            {resetMode ? 'Back to Sign In' : 'Forgot Password?'}
          </button>
        </div>

        <details className="setup-guide">
          <summary>First-time Admin Setup Guide</summary>
          <ol>
            <li>
              In Firebase Console &rarr; <strong>Authentication</strong>, add an
              email/password user and copy its <strong>UID</strong>.
            </li>
            <li>
              In <strong>Cloud Firestore</strong>, create document{' '}
              <span className="code-inline">users/&lt;UID&gt;</span> with{' '}
              <span className="code-inline">role: &quot;admin&quot;</span>,{' '}
              <span className="code-inline">approvalStatus: &quot;approved&quot;</span>,
              and <span className="code-inline">isActive: true</span>.
            </li>
            <li>Sign in above using that account.</li>
          </ol>
        </details>
      </div>
    </div>
  )
}
