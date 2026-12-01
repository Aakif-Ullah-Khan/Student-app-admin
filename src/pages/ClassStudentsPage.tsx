import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  ArrowRightLeft,
  Download,
  Edit3,
  Plus,
  Search,
  Trash2,
  Upload,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { ConfirmDialog } from '../components/common/ConfirmDialog'
import { StatusBadge } from '../components/common/StatusBadge'
import { BulkCsvImportModal } from '../components/modals/BulkCsvImportModal'
import { StudentFormModal } from '../components/modals/StudentFormModal'
import { TransferStudentModal } from '../components/modals/TransferStudentModal'
import { useAdminAuth } from '../context/useAdminAuth'
import { useAdminData } from '../context/useAdminData'
import {
  addStudentToClass,
  bulkImportStudents,
  deleteStudentFromClass,
  subscribeClassStudents,
  toggleStudentActive,
  transferStudentBetweenClasses,
  updateStudentDetails,
  type StudentInput,
} from '../services/studentService'
import type { ClassDoc, StudentDoc } from '../types/models'
import { downloadCsv, getFirebaseErrorMessage } from '../utils/formatters'

export function ClassStudentsPage() {
  const { classId = '' } = useParams()
  const { user, adminName } = useAdminAuth()
  const { classes } = useAdminData()

  const classDoc = useMemo(
    () => classes.find((c) => c.id === classId) ?? null,
    [classes, classId],
  )

  const [studentsState, setStudentsState] = useState<{
    classId: string
    items: StudentDoc[]
  }>({ classId: '', items: [] })
  const [error, setError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>(
    'all',
  )

  const [formOpen, setFormOpen] = useState(false)
  const [editingStudent, setEditingStudent] = useState<StudentDoc | null>(null)
  const [bulkOpen, setBulkOpen] = useState(false)
  const [transferStudent, setTransferStudent] = useState<StudentDoc | null>(
    null,
  )
  const [deletingStudent, setDeletingStudent] = useState<StudentDoc | null>(
    null,
  )
  const [busyDelete, setBusyDelete] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  const showToast = (msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast(null), 4000)
  }

  useEffect(() => {
    if (!classId) return
    const unsub = subscribeClassStudents(
      classId,
      (items) => {
        setStudentsState({ classId, items })
        setError(null)
      },
      (err) => {
        setError(getFirebaseErrorMessage(err))
        setStudentsState({ classId, items: [] })
      },
    )
    return () => unsub()
  }, [classId])

  const loadingStudents = Boolean(classId) && studentsState.classId !== classId
  const students = useMemo(
    () => (loadingStudents ? [] : studentsState.items),
    [loadingStudents, studentsState.items],
  )

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return students.filter((student) => {
      if (statusFilter === 'active' && !student.isActive) return false
      if (statusFilter === 'inactive' && student.isActive) return false
      if (!q) return true
      return (
        student.name.toLowerCase().includes(q) ||
        student.rollNo.toLowerCase().includes(q) ||
        student.guardianName.toLowerCase().includes(q) ||
        student.guardianPhone.toLowerCase().includes(q)
      )
    })
  }, [students, searchQuery, statusFilter])

  const classLabel = classDoc
    ? `${classDoc.name} · ${classDoc.subject}`
    : classId

  const handleSaveStudent = async (input: StudentInput) => {
    if (editingStudent) {
      await updateStudentDetails(
        classId,
        editingStudent.id,
        input,
        user?.uid ?? '',
        adminName,
      )
      showToast(`Updated ${input.name}.`)
    } else {
      await addStudentToClass(
        classId,
        classLabel,
        input,
        user?.uid ?? '',
        adminName,
      )
      showToast(`Added ${input.name} to ${classLabel}.`)
    }
  }

  const handleBulkImport = async (rows: StudentInput[]) => {
    const count = await bulkImportStudents(
      classId,
      classLabel,
      rows,
      user?.uid ?? '',
      adminName,
    )
    showToast(`Imported ${count} students into ${classLabel}.`)
  }

  const handleToggleActive = async (student: StudentDoc) => {
    try {
      await toggleStudentActive(
        classId,
        student,
        !student.isActive,
        user?.uid ?? '',
        adminName,
      )
      showToast(
        `${student.isActive ? 'Deactivated' : 'Reactivated'} ${student.name}.`,
      )
    } catch (err) {
      setError(getFirebaseErrorMessage(err))
    }
  }

  const handleTransfer = async (student: StudentDoc, target: ClassDoc) => {
    await transferStudentBetweenClasses({
      fromClassId: classId,
      fromClassLabel: classLabel,
      toClassId: target.id,
      toClassLabel: `${target.name} · ${target.subject}`,
      student,
      adminUid: user?.uid ?? '',
      adminName,
    })
    showToast(`Transferred ${student.name} to ${target.name} · ${target.subject}.`)
  }

  const handleConfirmDelete = async () => {
    if (!deletingStudent) return
    setBusyDelete(true)
    try {
      await deleteStudentFromClass(
        classId,
        classLabel,
        deletingStudent,
        user?.uid ?? '',
        adminName,
      )
      showToast(`Deleted ${deletingStudent.name}.`)
      setDeletingStudent(null)
    } catch (err) {
      setError(getFirebaseErrorMessage(err))
    } finally {
      setBusyDelete(false)
    }
  }

  const handleExportCsv = () => {
    downloadCsv(`${classId}-students.csv`, [
      ['Roll No', 'Name', 'Guardian Name', 'Guardian Phone', 'Status'],
      ...students.map((s) => [
        s.rollNo,
        s.name,
        s.guardianName,
        s.guardianPhone,
        s.isActive ? 'Active' : 'Inactive',
      ]),
    ])
  }

  return (
    <>
      <div className="section-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Link to="/classes" className="icon-btn" aria-label="Back to classes">
            <ArrowLeft size={16} />
          </Link>
          <div>
            <h2 className="section-title">{classLabel}</h2>
            <p className="section-subtitle">
              Firestore path:{' '}
              <span className="code-inline">classes/{classId}/students</span> ·{' '}
              {students.filter((s) => s.isActive).length} active students
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleExportCsv}
            disabled={students.length === 0}
          >
            <Download size={15} />
            Export CSV
          </button>
          <button
            type="button"
            className="btn btn-soft"
            onClick={() => setBulkOpen(true)}
          >
            <Upload size={15} />
            Bulk CSV Import
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setEditingStudent(null)
              setFormOpen(true)
            }}
          >
            <Plus size={16} />
            Add Student
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="toolbar">
        <div className="search-box">
          <Search size={16} className="search-icon" />
          <input
            className="input search-input"
            placeholder="Search by roll no, name, or guardian..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', gap: 6 }}>
          {(['all', 'active', 'inactive'] as const).map((filter) => (
            <button
              key={filter}
              type="button"
              className={`btn btn-sm ${statusFilter === filter ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setStatusFilter(filter)}
            >
              {filter.charAt(0).toUpperCase() + filter.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div className="card">
        {loadingStudents ? (
          <div className="card-body">
            <p className="muted-text" style={{ margin: 0 }}>
              Loading student roster...
            </p>
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">
              <Users size={24} />
            </div>
            <h3 style={{ margin: 0 }}>No students in this class yet</h3>
            <p className="muted-text" style={{ margin: 0 }}>
              Add students individually or bulk-import from CSV. Only admins can
              modify rosters.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setEditingStudent(null)
                setFormOpen(true)
              }}
            >
              <Plus size={16} />
              Add First Student
            </button>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Roll No</th>
                  <th>Student Name</th>
                  <th>Guardian</th>
                  <th>Phone</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map((student) => (
                  <tr key={student.id}>
                    <td>
                      <strong>{student.rollNo}</strong>
                    </td>
                    <td>{student.name}</td>
                    <td>{student.guardianName || '—'}</td>
                    <td>{student.guardianPhone || '—'}</td>
                    <td>
                      <StatusBadge
                        tone={student.isActive ? 'success' : 'neutral'}
                      >
                        {student.isActive ? 'Active' : 'Inactive'}
                      </StatusBadge>
                    </td>
                    <td>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'flex-end',
                          gap: 6,
                        }}
                      >
                        <button
                          type="button"
                          className="icon-btn"
                          title="Edit student"
                          aria-label="Edit student"
                          onClick={() => {
                            setEditingStudent(student)
                            setFormOpen(true)
                          }}
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          title="Transfer student"
                          aria-label="Transfer student"
                          onClick={() => setTransferStudent(student)}
                        >
                          <ArrowRightLeft size={14} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          title={
                            student.isActive
                              ? 'Deactivate student'
                              : 'Reactivate student'
                          }
                          aria-label={
                            student.isActive
                              ? 'Deactivate student'
                              : 'Reactivate student'
                          }
                          onClick={() => void handleToggleActive(student)}
                        >
                          {student.isActive ? (
                            <UserX size={14} />
                          ) : (
                            <UserCheck size={14} />
                          )}
                        </button>
                        <button
                          type="button"
                          className="icon-btn danger"
                          title="Delete student"
                          aria-label="Delete student"
                          onClick={() => setDeletingStudent(student)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <StudentFormModal
        open={formOpen}
        initialStudent={editingStudent}
        onClose={() => setFormOpen(false)}
        onSubmit={handleSaveStudent}
      />

      <BulkCsvImportModal
        open={bulkOpen}
        classLabel={classLabel}
        onClose={() => setBulkOpen(false)}
        onImport={handleBulkImport}
      />

      <TransferStudentModal
        student={transferStudent}
        currentClassId={classId}
        classes={classes}
        onClose={() => setTransferStudent(null)}
        onTransfer={handleTransfer}
      />

      <ConfirmDialog
        open={Boolean(deletingStudent)}
        title="Delete Student"
        message={
          deletingStudent
            ? `Permanently delete ${deletingStudent.name} (Roll ${deletingStudent.rollNo}) from ${classLabel}?`
            : ''
        }
        confirmLabel="Delete Student"
        busy={busyDelete}
        onCancel={() => setDeletingStudent(null)}
        onConfirm={() => void handleConfirmDelete()}
      />

      {toast && <div className="toast">{toast}</div>}
    </>
  )
}
