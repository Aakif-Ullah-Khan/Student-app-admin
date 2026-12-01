import { useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import type { StudentInput } from '../../services/studentService'
import type { StudentDoc } from '../../types/models'

interface StudentFormModalProps {
  open: boolean
  initialStudent: StudentDoc | null
  onClose: () => void
  onSubmit: (input: StudentInput) => Promise<void>
}

function StudentFormModalContent({
  initialStudent,
  onClose,
  onSubmit,
}: Omit<StudentFormModalProps, 'open'>) {
  const [rollNo, setRollNo] = useState(initialStudent?.rollNo ?? '')
  const [name, setName] = useState(initialStudent?.name ?? '')
  const [guardianName, setGuardianName] = useState(
    initialStudent?.guardianName ?? '',
  )
  const [guardianPhone, setGuardianPhone] = useState(
    initialStudent?.guardianPhone ?? '',
  )
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)

    if (!rollNo.trim() || !name.trim()) {
      setError('Roll number and student full name are required.')
      return
    }

    setSubmitting(true)
    try {
      await onSubmit({
        rollNo: rollNo.trim(),
        name: name.trim(),
        guardianName: guardianName.trim(),
        guardianPhone: guardianPhone.trim(),
      })
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save student.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true">
      <div className="modal-card" style={{ maxWidth: 500 }}>
        <div className="modal-header">
          <h3 className="modal-title">
            {initialStudent ? 'Edit Student' : 'Add Student'}
          </h3>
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
                <label className="field-label" htmlFor="student-rollno">
                  Roll No
                </label>
                <input
                  id="student-rollno"
                  className="input"
                  value={rollNo}
                  onChange={(e) => setRollNo(e.target.value)}
                  placeholder="e.g. 101"
                  required
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="student-name">
                  Student Name
                </label>
                <input
                  id="student-name"
                  className="input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Ayesha Khan"
                  required
                />
              </div>
            </div>

            <div className="form-grid-2">
              <div className="field">
                <label className="field-label" htmlFor="student-guardian">
                  Guardian Name
                </label>
                <input
                  id="student-guardian"
                  className="input"
                  value={guardianName}
                  onChange={(e) => setGuardianName(e.target.value)}
                  placeholder="Optional"
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="student-phone">
                  Guardian Phone
                </label>
                <input
                  id="student-phone"
                  className="input"
                  value={guardianPhone}
                  onChange={(e) => setGuardianPhone(e.target.value)}
                  placeholder="Optional"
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
                ? 'Saving...'
                : initialStudent
                  ? 'Save Changes'
                  : 'Add Student'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export function StudentFormModal(props: StudentFormModalProps) {
  if (!props.open) return null
  return (
    <StudentFormModalContent
      key={props.initialStudent?.id ?? '__new__'}
      initialStudent={props.initialStudent}
      onClose={props.onClose}
      onSubmit={props.onSubmit}
    />
  )
}
