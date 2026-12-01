import { useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import type { ClassDoc } from '../../types/models'
import { normalizeClassName } from '../../utils/formatters'

interface EditClassModalProps {
  classDoc: ClassDoc | null
  onClose: () => void
  onSubmit: (
    classId: string,
    payload: {
      name: string
      subject: string
      section: string
      room: string
      time: string
    },
  ) => Promise<void>
}

function EditClassModalForm({
  classDoc,
  onClose,
  onSubmit,
}: {
  classDoc: ClassDoc
  onClose: () => void
  onSubmit: EditClassModalProps['onSubmit']
}) {
  const [name, setName] = useState(classDoc.name)
  const [subject, setSubject] = useState(classDoc.subject)
  const [section, setSection] = useState(classDoc.section)
  const [room, setRoom] = useState(classDoc.room)
  const [time, setTime] = useState(classDoc.time)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)

    const cleanName = normalizeClassName(name)
    const cleanSubject = subject.trim()
    if (!cleanName || !cleanSubject) {
      setError('Class name and subject are required.')
      return
    }

    setSubmitting(true)
    try {
      await onSubmit(classDoc.id, {
        name: cleanName,
        subject: cleanSubject,
        section: section.trim(),
        room: room.trim(),
        time: time.trim(),
      })
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update class.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true">
      <div className="modal-card">
        <div className="modal-header">
          <h3 className="modal-title">Edit Class Details</h3>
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

            <div className="form-grid-2">
              <div className="field">
                <label className="field-label" htmlFor="edit-class-name">
                  Class Name
                </label>
                <input
                  id="edit-class-name"
                  className="input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="edit-class-subject">
                  Subject
                </label>
                <input
                  id="edit-class-subject"
                  className="input"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-grid-3">
              <div className="field">
                <label className="field-label" htmlFor="edit-class-section">
                  Section
                </label>
                <input
                  id="edit-class-section"
                  className="input"
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                  placeholder="Optional"
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="edit-class-room">
                  Room
                </label>
                <input
                  id="edit-class-room"
                  className="input"
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                  placeholder="Room 101"
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="edit-class-time">
                  Time Slot
                </label>
                <input
                  id="edit-class-time"
                  className="input"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  placeholder="08:30 AM – 09:30 AM"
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
              {submitting ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export function EditClassModal({
  classDoc,
  onClose,
  onSubmit,
}: EditClassModalProps) {
  if (!classDoc) return null
  return (
    <EditClassModalForm
      key={classDoc.id}
      classDoc={classDoc}
      onClose={onClose}
      onSubmit={onSubmit}
    />
  )
}
