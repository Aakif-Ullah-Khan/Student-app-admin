import { createContext, useContext } from 'react'
import type { ClassDoc, UserProfile } from '../types/models'

export interface AdminDataContextValue {
  classes: ClassDoc[]
  users: UserProfile[]
  teachers: UserProfile[]
  admins: UserProfile[]
  approvedTeachers: UserProfile[]
  pendingTeachers: UserProfile[]
  isLoading: boolean
  error: string | null
}

export const AdminDataContext = createContext<
  AdminDataContextValue | undefined
>(undefined)

export function useAdminData(): AdminDataContextValue {
  const context = useContext(AdminDataContext)
  if (!context) {
    throw new Error('useAdminData must be used within AdminDataProvider.')
  }
  return context
}
