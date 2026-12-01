import { useMemo, useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import type { StudentInput } from '../../services/studentService'

interface BulkCsvImportModalProps {
  open: boolean
  classLabel: string
  onClose: () => void
  onImport: (rows: StudentInput[]) => Promise<void>
}

function parseCsvLines(text: string): StudentInput[] {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)

  const parsed: StudentInput[] = []
  for (let i = 0; i < lines.length; i += 1) {
    const parts = lines[i].split(',').map((part) => part.trim())
    if (parts.length < 2) continue
    if (
      i === 0 &&
      parts[0].toLowerCase().includes('roll') &&
      parts[1].toLowerCase().includes('name')
    ) {
      continue
    }
    const [rollNo, name, guardianName = '', guardianPhone = ''] = parts
    if (!rollNo || !name) continue
    parsed.push({ rollNo, name, guardianName, guardianPhone })
  }
  return parsed
}

export function BulkCsvImportModal({
  open,
  classLabel,
  onClose,
  onImport,
}: BulkCsvImportModalProps) {
  const [rawText, setRawText] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const parsedRows = useMemo(() => parseCsvLines(rawText), [rawText])

  if (!open) return null

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    if (parsedRows.length === 0) {
      setError('Enter at least one valid row in "rollNo,name" format.')
      return
    }
    setSubmitting(true)
    try {
      await onImport(parsedRows)
      setRawText('')
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bulk import failed.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true">
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <h3 className="modal-title">Bulk CSV Student Import</h3>
            <p className="section-subtitle">{classLabel}</p>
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
              <label className="field-label" htmlFor="bulk-csv-input">
                Paste CSV rows (<span className="code-inline">rollNo,name,guardianName,guardianPhone</span>)
              </label>
              <textarea
                id="bulk-csv-input"
                className="textarea"
                rows={7}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder={
                  '101,Ayesha Khan,Tariq Khan,+92 300 1234567\n102,Bilal Ahmed,Farooq Ahmed,+92 301 7654321'
                }
              />
            </div>

            <div className="muted-text">
              Parsed ready rows: <strong>{parsedRows.length}</strong>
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
              disabled={submitting || parsedRows.length === 0}
            >
              {submitting
                ? 'Importing...'
                : `Import ${parsedRows.length} Students`}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
