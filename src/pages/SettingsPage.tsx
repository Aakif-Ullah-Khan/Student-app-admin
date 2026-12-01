import { useEffect, useState, type FormEvent } from 'react'
import { Save } from 'lucide-react'
import { StatusBadge } from '../components/common/StatusBadge'
import { useAdminAuth } from '../context/useAdminAuth'
import { subscribeAuditLogs } from '../services/auditService'
import {
  DEFAULT_APP_SETTINGS,
  saveAppSettings,
  subscribeAppSettings,
} from '../services/settingsService'
import type { AppControlSettings, AuditLogDoc } from '../types/models'
import { formatTimestamp, getFirebaseErrorMessage } from '../utils/formatters'

export function SettingsPage() {
  const { user, adminName } = useAdminAuth()
  const [settings, setSettings] =
    useState<AppControlSettings>(DEFAULT_APP_SETTINGS)
  const [logs, setLogs] = useState<AuditLogDoc[]>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    const unsubSettings = subscribeAppSettings(
      (data) => setSettings(data),
      (err) => setError(getFirebaseErrorMessage(err)),
    )
    const unsubLogs = subscribeAuditLogs(
      (items) => setLogs(items),
      () => {},
    )
    return () => {
      unsubSettings()
      unsubLogs()
    }
  }, [])

  const handleSave = async (event: FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setError(null)
    try {
      await saveAppSettings(settings, user?.uid ?? '', adminName)
      setToast('Saved app control settings to Firestore.')
      window.setTimeout(() => setToast(null), 3500)
    } catch (err) {
      setError(getFirebaseErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        <form onSubmit={(e) => void handleSave(e)}>
          <div
            className="card-body"
            style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
          >
            <div className="section-header">
              <div>
                <h2 className="section-title">Remote App Control</h2>
                <p className="section-subtitle">
                  Stored at{' '}
                  <span className="code-inline">settings/appControl</span> for
                  the teacher mobile app.
                </p>
              </div>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={saving}
              >
                <Save size={15} />
                {saving ? 'Saving...' : 'Save Settings'}
              </button>
            </div>

            <div className="form-grid-2">
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: 12,
                  border: '1px solid var(--border)',
                  borderRadius: 12,
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={settings.allowSignup}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      allowSignup: e.target.checked,
                    }))
                  }
                />
                <div>
                  <div style={{ fontWeight: 600 }}>Allow Teacher Signup</div>
                  <div className="muted-text" style={{ fontSize: '0.8rem' }}>
                    Enable or pause self-registration in the mobile app.
                  </div>
                </div>
              </label>

              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: 12,
                  border: '1px solid var(--border)',
                  borderRadius: 12,
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={settings.enableLateStatus}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      enableLateStatus: e.target.checked,
                    }))
                  }
                />
                <div>
                  <div style={{ fontWeight: 600 }}>
                    Enable &quot;Late&quot; Status
                  </div>
                  <div className="muted-text" style={{ fontSize: '0.8rem' }}>
                    Toggle between 3-state (Present/Absent/Late) and 2-state
                    roll call.
                  </div>
                </div>
              </label>
            </div>

            <div className="form-grid-2">
              <div className="field">
                <label className="field-label" htmlFor="lock-hours">
                  Attendance Lock Window (Hours)
                </label>
                <input
                  id="lock-hours"
                  type="number"
                  min={1}
                  max={168}
                  className="input"
                  value={settings.attendanceLockHours}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      attendanceLockHours: Number(e.target.value) || 24,
                    }))
                  }
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="low-att-threshold">
                  Low Attendance Threshold (%)
                </label>
                <input
                  id="low-att-threshold"
                  type="number"
                  min={10}
                  max={100}
                  className="input"
                  value={settings.lowAttendanceThreshold}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      lowAttendanceThreshold: Number(e.target.value) || 75,
                    }))
                  }
                />
              </div>
            </div>

            <div
              style={{
                borderTop: '1px solid var(--border)',
                paddingTop: 14,
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={settings.announcement.enabled}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      announcement: {
                        ...prev.announcement,
                        enabled: e.target.checked,
                      },
                    }))
                  }
                />
                Show Announcement Banner on Teacher App
              </label>

              <div className="form-grid-2">
                <div className="field">
                  <label className="field-label" htmlFor="announcement-title">
                    Announcement Title
                  </label>
                  <input
                    id="announcement-title"
                    className="input"
                    value={settings.announcement.title}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        announcement: {
                          ...prev.announcement,
                          title: e.target.value,
                        },
                      }))
                    }
                    placeholder="e.g. Exam Schedule Notice"
                  />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="announcement-msg">
                    Message
                  </label>
                  <input
                    id="announcement-msg"
                    className="input"
                    value={settings.announcement.message}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        announcement: {
                          ...prev.announcement,
                          message: e.target.value,
                        },
                      }))
                    }
                    placeholder="Message shown to teachers"
                  />
                </div>
              </div>
            </div>
          </div>
        </form>
      </div>

      <div className="card">
        <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <h2 className="section-title">Admin Audit Logs</h2>
            <p className="section-subtitle">
              Recent actions recorded in <span className="code-inline">auditLogs/</span>
            </p>
          </div>

          {logs.length === 0 ? (
            <p className="muted-text" style={{ margin: 0 }}>
              No audit log entries recorded yet.
            </p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Action</th>
                    <th>Details</th>
                    <th>Actor</th>
                    <th>Time</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log) => (
                    <tr key={log.id}>
                      <td>
                        <StatusBadge tone="info">{log.action}</StatusBadge>
                      </td>
                      <td>{log.details}</td>
                      <td>{log.actorName}</td>
                      <td>{formatTimestamp(log.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {toast && <div className="toast">{toast}</div>}
    </>
  )
}
