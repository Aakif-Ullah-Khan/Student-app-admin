import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { subscribeClasses } from '../services/classService'
import { subscribeUsers } from '../services/teacherService'
import type { ClassDoc, UserProfile } from '../types/models'
import { getFirebaseErrorMessage } from '../utils/formatters'
import { useAdminAuth } from './useAdminAuth'
import { AdminDataContext } from './useAdminData'

export function AdminDataProvider({ children }: { children: ReactNode }) {
  const { isAdmin, user } = useAdminAuth()
  const activeUid = isAdmin && user ? user.uid : null

  const [classesState, setClassesState] = useState<{
    uid: string | null
    items: ClassDoc[]
  }>({ uid: null, items: [] })
  const [usersState, setUsersState] = useState<{
    uid: string | null
    items: UserProfile[]
  }>({ uid: null, items: [] })
  const [errorState, setErrorState] = useState<{
    uid: string | null
    message: string | null
  }>({ uid: null, message: null })

  useEffect(() => {
    if (!activeUid) return

    const unsubClasses = subscribeClasses(
      (data) => setClassesState({ uid: activeUid, items: data }),
      (err) => {
        setErrorState({
          uid: activeUid,
          message: getFirebaseErrorMessage(err),
        })
        setClassesState({ uid: activeUid, items: [] })
      },
    )

    const unsubUsers = subscribeUsers(
      (data) => setUsersState({ uid: activeUid, items: data }),
      (err) => {
        setErrorState({
          uid: activeUid,
          message: getFirebaseErrorMessage(err),
        })
        setUsersState({ uid: activeUid, items: [] })
      },
    )

    return () => {
      unsubClasses()
      unsubUsers()
    }
  }, [activeUid])

  const classes = useMemo(
    () => (activeUid && classesState.uid === activeUid ? classesState.items : []),
    [activeUid, classesState],
  )
  const users = useMemo(
    () => (activeUid && usersState.uid === activeUid ? usersState.items : []),
    [activeUid, usersState],
  )
  const error =
    activeUid && errorState.uid === activeUid ? errorState.message : null

  const teachers = useMemo(
    () => users.filter((u) => u.role === 'teacher'),
    [users],
  )
  const admins = useMemo(
    () => users.filter((u) => u.role === 'admin'),
    [users],
  )
  const approvedTeachers = useMemo(
    () =>
      teachers.filter(
        (t) => t.approvalStatus === 'approved' && t.isActive === true,
      ),
    [teachers],
  )
  const pendingTeachers = useMemo(
    () => teachers.filter((t) => t.approvalStatus === 'pending'),
    [teachers],
  )

  const isLoading =
    Boolean(activeUid) &&
    (classesState.uid !== activeUid || usersState.uid !== activeUid)

  return (
    <AdminDataContext.Provider
      value={{
        classes,
        users,
        teachers,
        admins,
        approvedTeachers,
        pendingTeachers,
        isLoading,
        error,
      }}
    >
      {children}
    </AdminDataContext.Provider>
  )
}
