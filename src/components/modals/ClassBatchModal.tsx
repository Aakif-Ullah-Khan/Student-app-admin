import { useMemo, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Copy, Plus, Trash2, X } from 'lucide-react'
import type { ClassDoc, ClassSubjectDraft, UserProfile } from '../../types/models'
import {
  buildClassDocId,
  compareNatural,
  normalizeClassName,
} from '../../utils/formatters'

const COMMON_SUBJECTS = [
  'Physics',
  'Urdu',
  'Mathematics',
  'English',
  'Chemistry',
  'Biology',
  'Computer Science',
  'General Science',
  'Islamiat',
  'Pakistan Studies',
]

const CLASS_PRESETS = [
  'Class 1',
  'Class 2',
  'Class 3',
  'Class 4',
  'Class 5',
  'Class 6',
  'Class 7',
  'Class 8',
  'Class 9',
  'Class 10',
]

interface ClassBatchModalProps {
  open: boolean
  initialClassName?: string
  existingClasses: ClassDoc[]
  approvedTeachers: UserProfile[]
  onClose: () => void
  onSubmit: (payload: {
    className: string
    section: string
    subjects: ClassSubjectDraft[]
  }) => Promise<void>
}

function emptyDraft(subject: string): ClassSubjectDraft {
  return {
    subject,
    room: '',
    time: '',
    teacherId: null,
    teacherName: '',
  }
}

function ClassBatchModalContent({
  initialClassName = '',
  existingClasses,
  approvedTeachers,
  onClose,
  onSubmit,
}: Omit<ClassBatchModalProps, 'open'>) {
  const [className, setClassName] = useState(initialClassName)
  const [section, setSection] = useState('')
  const [customSubject, setCustomSubject] = useState('')
  const [drafts, setDrafts] = useState<ClassSubjectDraft[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const existingClassGroups = useMemo(() => {
    const map = new Map<string, string[]>()
    for (const item of existingClasses) {
      if (item.isArchived) continue
      const list = map.get(item.name) ?? []
      if (!list.includes(item.subject)) {
        list.push(item.subject)
      }
      map.set(item.name, list)
    }
    return Array.from(map.entries()).sort(([a], [b]) => compareNatural(a, b))
  }, [existingClasses])

  const normalizedName = normalizeClassName(className)

  const existingSubjectSetForTarget = new Set(
    existingClasses
      .filter(
        (item) =>
          !item.isArchived &&
          item.name.trim().toLowerCase() === normalizedName.toLowerCase() &&
          item.section.trim().toLowerCase() === section.trim().toLowerCase(),
      )
      .map((item) => item.subject.trim().toLowerCase()),
  )

  const selectedSubjectSet = new Set(
    drafts.map((d) => d.subject.trim().toLowerCase()),
  )

  const addSubjectNames = (names: string[]) => {
    setError(null)
    setDrafts((prev) => {
      const next = [...prev]
      const seen = new Set(next.map((d) => d.subject.trim().toLowerCase()))
      for (const raw of names) {
        const clean = raw.trim()
        if (!clean) continue
        const key = clean.toLowerCase()
        if (!seen.has(key)) {
          seen.add(key)
          next.push(emptyDraft(clean))
        }
      }
      return next
    })
  }

  const toggleChipSubject = (subject: string) => {
    const key = subject.toLowerCase()
    if (selectedSubjectSet.has(key)) {
      setDrafts((prev) =>
        prev.filter((d) => d.subject.trim().toLowerCase() !== key),
      )
    } else {
      addSubjectNames([subject])
    }
  }

  const handleAddCustomSubjects = () => {
    const parts = customSubject
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    if (parts.length === 0) return
    addSubjectNames(parts)
    setCustomSubject('')
  }

  const handleCustomKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      handleAddCustomSubjects()
    }
  }

  const updateDraft = (index: number, patch: Partial<ClassSubjectDraft>) => {
    setDrafts((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item)),
    )
  }

  const removeDraft = (index: number) => {
    setDrafts((prev) => prev.filter((_, idx) => idx !== index))
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)

    if (!normalizedName) {
      setError('Please enter a class name (for example, Class 1).')
      return
    }

    const pendingCustom = customSubject
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)

    const mergedDrafts = [...drafts]
    const seen = new Set(
      mergedDrafts.map((d) => d.subject.trim().toLowerCase()),
    )
    for (const extra of pendingCustom) {
      if (!seen.has(extra.toLowerCase())) {
        seen.add(extra.toLowerCase())
        mergedDrafts.push(emptyDraft(extra))
      }
    }

    if (mergedDrafts.length === 0) {
      setError(
        'Select or enter at least one subject (for example, Physics or Urdu).',
      )
      return
    }

    setSubmitting(true)
    try {
      await onSubmit({
        className: normalizedName,
        section: section.trim(),
        subjects: mergedDrafts,
      })
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create classes.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true">
      <div className="modal-card wide">
        <div className="modal-header">
          <div>
            <h3 className="modal-title">
              {initialClassName
                ? `Add Subjects to ${initialClassName}`
                : 'Create Class Tab & Subjects'}
            </h3>
            <p className="section-subtitle">
              Creates a Firestore document in{' '}
              <span className="code-inline">classes/</span> for each subject
              inside the class tab.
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

            <div className="form-grid-2">
              <div className="field">
                <label className="field-label" htmlFor="batch-class-name">
                  Class Name (Tab)
                </label>
                <input
                  id="batch-class-name"
                  className="input"
                  placeholder="e.g. Class 1"
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  list="class-presets-list"
                  required
                />
                <datalist id="class-presets-list">
                  {CLASS_PRESETS.map((preset) => (
                    <option key={preset} value={preset} />
                  ))}
                </datalist>
              </div>

              <div className="field">
                <label className="field-label" htmlFor="batch-class-section">
                  Section (Optional)
                </label>
                <input
                  id="batch-class-section"
                  className="input"
                  placeholder="e.g. A, B, Morning"
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                />
              </div>
            </div>

            {existingClassGroups.length > 0 && (
              <div className="field">
                <span className="field-label">
                  Copy Subjects From Existing Class
                </span>
                <div className="chip-grid">
                  {existingClassGroups.map(([groupName, subjects]) => (
                    <button
                      key={groupName}
                      type="button"
                      className="subject-chip"
                      onClick={() => addSubjectNames(subjects)}
                    >
                      <Copy size={13} />
                      {groupName} ({subjects.length})
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="field">
              <span className="field-label">Quick Subject Picker</span>
              <div className="chip-grid">
                {COMMON_SUBJECTS.map((subject) => {
                  const isSelected = selectedSubjectSet.has(
                    subject.toLowerCase(),
                  )
                  const alreadyExists = existingSubjectSetForTarget.has(
                    subject.toLowerCase(),
                  )
                  return (
                    <button
                      key={subject}
                      type="button"
                      className={`subject-chip ${isSelected ? 'selected' : ''}`}
                      onClick={() => toggleChipSubject(subject)}
                      title={
                        alreadyExists
                          ? `${subject} already exists in ${normalizedName}`
                          : undefined
                      }
                    >
                      {isSelected ? '✓ ' : '+ '}
                      {subject}
                      {alreadyExists ? ' (exists)' : ''}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="custom-subject-input">
                Add Custom Subjects (comma-separated or press Enter)
              </label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  id="custom-subject-input"
                  className="input"
                  placeholder="e.g. Physics, Urdu, Civics"
                  value={customSubject}
                  onChange={(e) => setCustomSubject(e.target.value)}
                  onKeyDown={handleCustomKeyDown}
                />
                <button
                  type="button"
                  className="btn btn-soft"
                  onClick={handleAddCustomSubjects}
                >
                  <Plus size={16} />
                  Add
                </button>
              </div>
            </div>

            {drafts.length > 0 && (
              <div className="field">
                <span className="field-label">
                  Subjects to Create ({drafts.length})
                </span>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {drafts.map((draft, index) => {
                    const isDuplicate = existingSubjectSetForTarget.has(
                      draft.subject.trim().toLowerCase(),
                    )
                    const previewId = buildClassDocId(
                      normalizedName || 'class',
                      draft.subject,
                      section,
                    )
                    return (
                      <div key={`${draft.subject}-${index}`} className="draft-subject-row">
                        <div>
                          <input
                            className="input"
                            value={draft.subject}
                            onChange={(e) =>
                              updateDraft(index, { subject: e.target.value })
                            }
                            placeholder="Subject"
                            aria-label="Subject name"
                          />
                          <div
                            className="muted-text"
                            style={{ fontSize: '0.72rem', marginTop: 3 }}
                          >
                            {isDuplicate
                              ? 'Already exists — will skip'
                              : `classes/${previewId}`}
                          </div>
                        </div>

                        <input
                          className="input"
                          value={draft.room}
                          onChange={(e) =>
                            updateDraft(index, { room: e.target.value })
                          }
                          placeholder="Room (optional)"
                          aria-label="Room"
                        />

                        <input
                          className="input"
                          value={draft.time}
                          onChange={(e) =>
                            updateDraft(index, { time: e.target.value })
                          }
                          placeholder="Time (optional)"
                          aria-label="Time slot"
                        />

                        <select
                          className="select"
                          value={draft.teacherId ?? ''}
                          onChange={(e) => {
                            const selected = approvedTeachers.find(
                              (t) => t.uid === e.target.value,
                            )
                            updateDraft(index, {
                              teacherId: selected ? selected.uid : null,
                              teacherName: selected ? selected.name : '',
                            })
                          }}
                          aria-label="Assign teacher"
                        >
                          <option value="">Unassigned teacher</option>
                          {approvedTeachers.map((teacher) => (
                            <option key={teacher.uid} value={teacher.uid}>
                              {teacher.name || teacher.email}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          className="icon-btn danger"
                          onClick={() => removeDraft(index)}
                          aria-label={`Remove ${draft.subject}`}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    )
                  })}
                </div>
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
              {submitting
                ? 'Saving to Firestore...'
                : `Create in Firestore (${drafts.length})`}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export function ClassBatchModal(props: ClassBatchModalProps) {
  if (!props.open) return null
  return (
    <ClassBatchModalContent
      key={props.initialClassName || '__new__'}
      initialClassName={props.initialClassName}
      existingClasses={props.existingClasses}
      approvedTeachers={props.approvedTeachers}
      onClose={props.onClose}
      onSubmit={props.onSubmit}
    />
  )
}
