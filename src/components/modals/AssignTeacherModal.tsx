import { useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import type { ClassDoc, UserProfile } from '../../types/models'

interface AssignTeacherModalProps {
  classDoc: ClassDoc | null
  approvedTeachers: UserProfile[]
  onClose: () => void
  onSubmit: (
    classDoc: ClassDoc,
    teacher: { uid: string; name: string } | null,
  ) => Promise<void>
}

function AssignTeacherModalForm({
  classDoc,
  approvedTeachers,
  onClose,
  onSubmit,
}: {
  classDoc: ClassDoc
  approvedTeachers: UserProfile[]
  onClose: () => void
  onSubmit: AssignTeacherModalProps['onSubmit']
}) {
  const [selectedUid, setSelectedUid] = useState(classDoc.teacherId ?? '')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const teacher = approvedTeachers.find((t) => t.uid === selectedUid)
      await onSubmit(
        classDoc,
        teacher
          ? { uid: teacher.uid, name: teacher.name || teacher.email }
          : null,
      )
      onClose()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to assign teacher.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true">
      <div className="modal-card" style={{ maxWidth: 480 }}>
        <div className="modal-header">
          <div>
            <h3 className="modal-title">Assign Teacher</h3>
            <p className="section-subtitle">
              {classDoc.name} · {classDoc.subject}
              {classDoc.section ? ` (${classDoc.section})` : ''}
            </p>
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

            {approvedTeachers.length === 0 ? (
              <div className="alert alert-warning">
                No approved active teachers found yet. Approve registered
                teachers in the Teachers page first.
              </div>
            ) : (
              <div className="field">
                <label className="field-label" htmlFor="assign-teacher-select">
                  Select Approved Teacher
                </label>
                <select
                  id="assign-teacher-select"
                  className="select"
                  value={selectedUid}
                  onChange={(e) => setSelectedUid(e.target.value)}
                >
                  <option value="">Unassigned (none)</option>
                  {approvedTeachers.map((teacher) => (
                    <option key={teacher.uid} value={teacher.uid}>
                      {teacher.name || teacher.email} ({teacher.email})
                    </option>
                  ))}
                </select>
              </div>
            )}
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
              {submitting ? 'Saving...' : 'Save Assignment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export function AssignTeacherModal({
  classDoc,
  approvedTeachers,
  onClose,
  onSubmit,
}: AssignTeacherModalProps) {
  if (!classDoc) return null
  return (
    <AssignTeacherModalForm
      key={classDoc.id}
      classDoc={classDoc}
      approvedTeachers={approvedTeachers}
      onClose={onClose}
      onSubmit={onSubmit}
    />
  )
}
