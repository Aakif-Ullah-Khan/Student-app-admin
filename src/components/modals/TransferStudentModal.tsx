import { useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import type { ClassDoc, StudentDoc } from '../../types/models'

interface TransferStudentModalProps {
  student: StudentDoc | null
  currentClassId: string
  classes: ClassDoc[]
  onClose: () => void
  onTransfer: (student: StudentDoc, targetClass: ClassDoc) => Promise<void>
}

function TransferStudentModalForm({
  student,
  targetOptions,
  onClose,
  onTransfer,
}: {
  student: StudentDoc
  targetOptions: ClassDoc[]
  onClose: () => void
  onTransfer: TransferStudentModalProps['onTransfer']
}) {
  const [targetId, setTargetId] = useState(targetOptions[0]?.id ?? '')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    const target = targetOptions.find((c) => c.id === targetId)
    if (!target) {
      setError('Select a destination class.')
      return
    }
    setSubmitting(true)
    try {
      await onTransfer(student, target)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Transfer failed.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true">
      <div className="modal-card" style={{ maxWidth: 460 }}>
        <div className="modal-header">
          <div>
            <h3 className="modal-title">Transfer Student</h3>
            <p className="section-subtitle">
              {student.name} (Roll {student.rollNo})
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
            {targetOptions.length === 0 ? (
              <div className="alert alert-warning">
                Create another active class before transferring students.
              </div>
            ) : (
              <div className="field">
                <label className="field-label" htmlFor="transfer-class-select">
                  Destination Class
                </label>
                <select
                  id="transfer-class-select"
                  className="select"
                  value={targetId}
                  onChange={(e) => setTargetId(e.target.value)}
                >
                  {targetOptions.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                      {item.section ? ` (${item.section})` : ''} · {item.subject}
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
              disabled={submitting || targetOptions.length === 0}
            >
              {submitting ? 'Transferring...' : 'Transfer Student'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export function TransferStudentModal({
  student,
  currentClassId,
  classes,
  onClose,
  onTransfer,
}: TransferStudentModalProps) {
  if (!student) return null
  const targetOptions = classes.filter(
    (c) => !c.isArchived && c.id !== currentClassId,
  )
  return (
    <TransferStudentModalForm
      key={`${student.id}-${currentClassId}`}
      student={student}
      targetOptions={targetOptions}
      onClose={onClose}
      onTransfer={onTransfer}
    />
  )
}
