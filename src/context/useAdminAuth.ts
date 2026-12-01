import { createContext, useContext } from 'react'
import type { User } from 'firebase/auth'
import type { UserProfile } from '../types/models'

export interface AdminAuthContextValue {
  user: User | null
  profile: UserProfile | null
  adminName: string
  isAdmin: boolean
  isLoading: boolean
  authError: string | null
  signIn: (email: string, password: string) => Promise<void>
  sendResetEmail: (email: string) => Promise<void>
  signOut: () => Promise<void>
  clearAuthError: () => void
}

export const AdminAuthContext = createContext<
  AdminAuthContextValue | undefined
>(undefined)

export function useAdminAuth(): AdminAuthContextValue {
  const context = useContext(AdminAuthContext)
  if (!context) {
    throw new Error('useAdminAuth must be used within AdminAuthProvider.')
  }
  return context
}
