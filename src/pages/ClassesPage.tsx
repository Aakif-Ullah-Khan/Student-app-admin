import { useMemo, useState } from 'react'
import {
  Archive,
  ArchiveRestore,
  BookOpen,
  Clock,
  Edit3,
  Layers,
  MapPin,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { ConfirmDialog } from '../components/common/ConfirmDialog'
import { StatusBadge } from '../components/common/StatusBadge'
import { AssignTeacherModal } from '../components/modals/AssignTeacherModal'
import { ClassBatchModal } from '../components/modals/ClassBatchModal'
import { EditClassModal } from '../components/modals/EditClassModal'
import { useAdminAuth } from '../context/useAdminAuth'
import { useAdminData } from '../context/useAdminData'
import {
  assignTeacherToClass,
  createClassSubjectsBatch,
  deleteClassDoc,
  setClassArchived,
  updateClassDetails,
} from '../services/classService'
import type { ClassDoc, ClassSubjectDraft } from '../types/models'
import { compareNatural, getFirebaseErrorMessage } from '../utils/formatters'

const ALL_TAB = '__ALL__'

export function ClassesPage() {
  const { user, adminName } = useAdminAuth()
  const { classes, approvedTeachers, isLoading } = useAdminData()
  const [searchParams, setSearchParams] = useSearchParams()

  const initialTab = searchParams.get('tab') || ALL_TAB
  const [selectedTab, setSelectedTab] = useState(initialTab)
  const [searchQuery, setSearchQuery] = useState('')
  const [showArchived, setShowArchived] = useState(false)

  const [batchModalOpen, setBatchModalOpen] = useState(false)
  const [batchDefaultClassName, setBatchDefaultClassName] = useState('')
  const [editingClass, setEditingClass] = useState<ClassDoc | null>(null)
  const [assigningClass, setAssigningClass] = useState<ClassDoc | null>(null)
  const [deletingClass, setDeletingClass] = useState<ClassDoc | null>(null)
  const [busyAction, setBusyAction] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const showToast = (message: string) => {
    setToast(message)
    window.setTimeout(() => setToast(null), 4000)
  }

  const visibleByArchive = useMemo(
    () => classes.filter((item) => (showArchived ? true : !item.isArchived)),
    [classes, showArchived],
  )

  const classTabs = useMemo(() => {
    const counts = new Map<string, number>()
    for (const item of visibleByArchive) {
      counts.set(item.name, (counts.get(item.name) ?? 0) + 1)
    }
    return Array.from(counts.entries()).sort(([a], [b]) =>
      compareNatural(a, b),
    )
  }, [visibleByArchive])

  const activeTab =
    selectedTab === ALL_TAB || classTabs.some(([name]) => name === selectedTab)
      ? selectedTab
      : ALL_TAB

  const filteredClasses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return visibleByArchive.filter((item) => {
      if (activeTab !== ALL_TAB && item.name !== activeTab) return false
      if (!q) return true
      return (
        item.name.toLowerCase().includes(q) ||
        item.subject.toLowerCase().includes(q) ||
        item.section.toLowerCase().includes(q) ||
        item.room.toLowerCase().includes(q) ||
        item.teacherName.toLowerCase().includes(q)
      )
    })
  }, [visibleByArchive, activeTab, searchQuery])

  const groupedClasses = useMemo(() => {
    const map = new Map<string, ClassDoc[]>()
    for (const item of filteredClasses) {
      const list = map.get(item.name) ?? []
      list.push(item)
      map.set(item.name, list)
    }
    return Array.from(map.entries()).sort(([a], [b]) => compareNatural(a, b))
  }, [filteredClasses])

  const selectTab = (tabName: string) => {
    setSelectedTab(tabName)
    if (tabName === ALL_TAB) {
      setSearchParams({})
    } else {
      setSearchParams({ tab: tabName })
    }
  }

  const openCreateModal = (prefillClassName = '') => {
    setActionError(null)
    setBatchDefaultClassName(prefillClassName)
    setBatchModalOpen(true)
  }

  const handleBatchCreate = async (payload: {
    className: string
    section: string
    subjects: ClassSubjectDraft[]
  }) => {
    setActionError(null)
    const result = await createClassSubjectsBatch({
      ...payload,
      existingClasses: classes,
      adminUid: user?.uid ?? '',
      adminName,
    })

    if (result.createdCount === 0 && result.skippedSubjects.length > 0) {
      showToast(
        `All selected subjects already exist in ${payload.className}.`,
      )
    } else {
      const skippedNote =
        result.skippedSubjects.length > 0
          ? ` (${result.skippedSubjects.length} duplicate skipped)`
          : ''
      showToast(
        `Saved ${result.createdCount} ${result.createdCount === 1 ? 'subject' : 'subjects'} under ${payload.className} in Firestore${skippedNote}.`,
      )
    }

    selectTab(payload.className)
  }

  const handleEditClass = async (
    classId: string,
    payload: {
      name: string
      subject: string
      section: string
      room: string
      time: string
    },
  ) => {
    setActionError(null)
    await updateClassDetails(classId, payload, user?.uid ?? '', adminName)
    showToast(`Updated ${payload.name} · ${payload.subject}.`)
  }

  const handleAssignTeacher = async (
    classDoc: ClassDoc,
    teacher: { uid: string; name: string } | null,
  ) => {
    setActionError(null)
    await assignTeacherToClass(
      classDoc.id,
      `${classDoc.name} · ${classDoc.subject}`,
      teacher,
      user?.uid ?? '',
      adminName,
    )
    showToast(
      teacher
        ? `Assigned ${teacher.name} to ${classDoc.name} · ${classDoc.subject}.`
        : `Unassigned teacher from ${classDoc.name} · ${classDoc.subject}.`,
    )
  }

  const handleToggleArchive = async (classDoc: ClassDoc) => {
    setActionError(null)
    try {
      await setClassArchived(
        classDoc.id,
        `${classDoc.name} · ${classDoc.subject}`,
        !classDoc.isArchived,
        user?.uid ?? '',
        adminName,
      )
      showToast(
        `${classDoc.isArchived ? 'Restored' : 'Archived'} ${classDoc.name} · ${classDoc.subject}.`,
      )
    } catch (err) {
      setActionError(getFirebaseErrorMessage(err))
    }
  }

  const handleConfirmDelete = async () => {
    if (!deletingClass) return
    setBusyAction(true)
    setActionError(null)
    try {
      await deleteClassDoc(
        deletingClass.id,
        `${deletingClass.name} · ${deletingClass.subject}`,
        user?.uid ?? '',
        adminName,
      )
      showToast(
        `Deleted ${deletingClass.name} · ${deletingClass.subject} from Firestore.`,
      )
      setDeletingClass(null)
    } catch (err) {
      setActionError(getFirebaseErrorMessage(err))
    } finally {
      setBusyAction(false)
    }
  }

  return (
    <>
      <div className="section-header">
        <div>
          <h2 className="section-title">Classes &amp; Subject Tabs</h2>
          <p className="section-subtitle">
            Organize classes into tabs (e.g., <strong>Class 1</strong> &rarr;{' '}
            <em>Physics, Urdu</em>; <strong>Class 2</strong> &rarr;{' '}
            <em>Physics, Urdu</em>) synced directly with Firestore{' '}
            <span className="code-inline">classes</span>.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={() =>
            openCreateModal(activeTab !== ALL_TAB ? activeTab : '')
          }
        >
          <Plus size={16} />
          {activeTab !== ALL_TAB
            ? `Add Subject to ${activeTab}`
            : 'New Class Tab'}
        </button>
      </div>

      {actionError && <div className="alert alert-error">{actionError}</div>}

      {/* Class Tabs Navigation Bar */}
      <div className="tabs-bar" role="tablist" aria-label="Class tabs">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === ALL_TAB}
          className={`class-tab ${activeTab === ALL_TAB ? 'active' : ''}`}
          onClick={() => selectTab(ALL_TAB)}
        >
          <Layers size={15} />
          All Classes
          <span className="class-tab-count">{visibleByArchive.length}</span>
        </button>

        {classTabs.map(([tabName, count]) => (
          <button
            key={tabName}
            type="button"
            role="tab"
            aria-selected={activeTab === tabName}
            className={`class-tab ${activeTab === tabName ? 'active' : ''}`}
            onClick={() => selectTab(tabName)}
          >
            {tabName}
            <span className="class-tab-count">{count}</span>
          </button>
        ))}

        <button
          type="button"
          className="class-tab"
          style={{ color: 'var(--primary)' }}
          onClick={() => openCreateModal('')}
        >
          <Plus size={15} />
          New Tab
        </button>
      </div>

      {/* Search & Archive Controls */}
      <div className="toolbar">
        <div className="search-box">
          <Search size={16} className="search-icon" />
          <input
            className="input search-input"
            placeholder="Search by class, subject, room, or teacher..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <label
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            fontSize: '0.88rem',
            fontWeight: 500,
            color: 'var(--text-secondary)',
            cursor: 'pointer',
          }}
        >
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(e) => setShowArchived(e.target.checked)}
          />
          Show archived classes
        </label>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="card">
          <div className="card-body">
            <p className="muted-text" style={{ margin: 0 }}>
              Loading classes from Cloud Firestore...
            </p>
          </div>
        </div>
      ) : groupedClasses.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <div className="empty-icon">
              <BookOpen size={24} />
            </div>
            <h3 style={{ margin: 0 }}>
              {searchQuery
                ? 'No matching classes found'
                : 'No classes in this view yet'}
            </h3>
            <p className="muted-text" style={{ maxWidth: 460, margin: 0 }}>
              Create a class tab like <strong>Class 1</strong> and add subjects
              such as <strong>Physics</strong> and <strong>Urdu</strong>. Each
              subject is saved in Firestore so teachers and students sync
              automatically.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() =>
                openCreateModal(activeTab !== ALL_TAB ? activeTab : '')
              }
            >
              <Plus size={16} />
              Create Class Tab &amp; Subjects
            </button>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {groupedClasses.map(([groupName, groupItems]) => (
            <section key={groupName} className="class-group-block">
              <div className="class-group-header">
                <div className="class-group-title">
                  <span>{groupName}</span>
                  <StatusBadge tone="info">
                    {groupItems.length}{' '}
                    {groupItems.length === 1 ? 'Subject' : 'Subjects'}
                  </StatusBadge>
                </div>

                <button
                  type="button"
                  className="btn btn-soft btn-sm"
                  onClick={() => openCreateModal(groupName)}
                >
                  <Plus size={14} />
                  Add Subject to {groupName}
                </button>
              </div>

              <div className="class-grid">
                {groupItems.map((cls) => (
                  <article key={cls.id} className="class-card">
                    <div className="class-card-top">
                      <span className="subject-pill">{cls.subject}</span>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {cls.isArchived && (
                          <StatusBadge tone="neutral">Archived</StatusBadge>
                        )}
                        {cls.teacherId ? (
                          <StatusBadge tone="success">
                            {cls.teacherName || 'Assigned'}
                          </StatusBadge>
                        ) : (
                          <StatusBadge tone="warning">Unassigned</StatusBadge>
                        )}
                      </div>
                    </div>

                    <div>
                      <h3 className="class-card-title">
                        {cls.name}
                        {cls.section ? ` · Section ${cls.section}` : ''}
                      </h3>
                      <div
                        className="muted-text"
                        style={{ fontSize: '0.75rem', marginTop: 2 }}
                      >
                        Firestore ID:{' '}
                        <span className="code-inline">{cls.id}</span>
                      </div>
                    </div>

                    <div className="class-meta-list">
                      <span className="class-meta-item">
                        <Users size={14} />
                        {cls.studentCount}{' '}
                        {cls.studentCount === 1 ? 'Student' : 'Students'}
                      </span>
                      {cls.room && (
                        <span className="class-meta-item">
                          <MapPin size={14} />
                          {cls.room}
                        </span>
                      )}
                      {cls.time && (
                        <span className="class-meta-item">
                          <Clock size={14} />
                          {cls.time}
                        </span>
                      )}
                    </div>

                    <div className="class-card-footer">
                      <div style={{ display: 'flex', gap: 6 }}>
                        <Link
                          to={`/classes/${cls.id}/students`}
                          className="btn btn-soft btn-sm"
                        >
                          <Users size={14} />
                          Students
                        </Link>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setAssigningClass(cls)}
                        >
                          <UserPlus size={14} />
                          Teacher
                        </button>
                      </div>

                      <div style={{ display: 'flex', gap: 5 }}>
                        <button
                          type="button"
                          className="icon-btn"
                          title="Edit class"
                          aria-label="Edit class"
                          onClick={() => setEditingClass(cls)}
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          title={cls.isArchived ? 'Restore class' : 'Archive class'}
                          aria-label={
                            cls.isArchived ? 'Restore class' : 'Archive class'
                          }
                          onClick={() => void handleToggleArchive(cls)}
                        >
                          {cls.isArchived ? (
                            <ArchiveRestore size={14} />
                          ) : (
                            <Archive size={14} />
                          )}
                        </button>
                        <button
                          type="button"
                          className="icon-btn danger"
                          title="Delete class"
                          aria-label="Delete class"
                          onClick={() => setDeletingClass(cls)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <ClassBatchModal
        open={batchModalOpen}
        initialClassName={batchDefaultClassName}
        existingClasses={classes}
        approvedTeachers={approvedTeachers}
        onClose={() => setBatchModalOpen(false)}
        onSubmit={handleBatchCreate}
      />

      <EditClassModal
        classDoc={editingClass}
        onClose={() => setEditingClass(null)}
        onSubmit={handleEditClass}
      />

      <AssignTeacherModal
        classDoc={assigningClass}
        approvedTeachers={approvedTeachers}
        onClose={() => setAssigningClass(null)}
        onSubmit={handleAssignTeacher}
      />

      <ConfirmDialog
        open={Boolean(deletingClass)}
        title="Delete Class Document"
        message={
          deletingClass
            ? `Delete "${deletingClass.name} · ${deletingClass.subject}" (classes/${deletingClass.id})? ${deletingClass.studentCount > 0 ? 'Note: students inside its subcollection will become orphaned unless transferred first. Prefer Archive if this class has history.' : 'This action cannot be undone.'}`
            : ''
        }
        confirmLabel="Delete Class"
        busy={busyAction}
        onCancel={() => setDeletingClass(null)}
        onConfirm={() => void handleConfirmDelete()}
      />

      {toast && <div className="toast">{toast}</div>}
    </>
  )
}
