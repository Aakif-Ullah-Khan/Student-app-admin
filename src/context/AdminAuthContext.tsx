import { useCallback, useEffect, useState, type ReactNode } from 'react'
import {
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth'
import { doc, getDoc } from 'firebase/firestore'
import { analyticsPromise, auth, db } from '../lib/firebase'
import { mapUserSnapshot, USERS_COLLECTION } from '../services/teacherService'
import type { UserProfile } from '../types/models'
import { getFirebaseErrorMessage } from '../utils/formatters'
import { AdminAuthContext } from './useAdminAuth'

async function verifyAdminSession(firebaseUser: User): Promise<{
  profile: UserProfile | null
  errorMessage: string | null
}> {
  let hasAdminClaim = false
  try {
    const tokenResult = await firebaseUser.getIdTokenResult()
    hasAdminClaim =
      tokenResult.claims.role === 'admin' || tokenResult.claims.admin === true
  } catch {
    hasAdminClaim = false
  }

  let profile: UserProfile | null = null
  try {
    const snap = await getDoc(doc(db, USERS_COLLECTION, firebaseUser.uid))
    if (snap.exists()) {
      profile = mapUserSnapshot(snap.id, snap.data())
    }
  } catch (error) {
    if (!hasAdminClaim) {
      return {
        profile: null,
        errorMessage: getFirebaseErrorMessage(error),
      }
    }
  }

  if (profile) {
    if (profile.role !== 'admin' && !hasAdminClaim) {
      return {
        profile: null,
        errorMessage:
          'Access denied. This portal is restricted to Administrators only.',
      }
    }
    if (!profile.isActive) {
      return {
        profile: null,
        errorMessage: 'This administrator account has been disabled.',
      }
    }
    return { profile, errorMessage: null }
  }

  if (hasAdminClaim) {
    return {
      profile: {
        uid: firebaseUser.uid,
        name: firebaseUser.displayName || 'Administrator',
        email: firebaseUser.email || '',
        role: 'admin',
        approvalStatus: 'approved',
        isActive: true,
        createdAt: null,
        updatedAt: null,
      },
      errorMessage: null,
    }
  }

  return {
    profile: null,
    errorMessage: `No admin profile found at users/${firebaseUser.uid}. Create that Firestore document with role: "admin" and isActive: true, then sign in again.`,
  }
}

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [authError, setAuthError] = useState<string | null>(null)

  useEffect(() => {
    void analyticsPromise

    let mounted = true
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        if (!mounted) return
        setUser(null)
        setProfile(null)
        setIsLoading(false)
        return
      }

      const result = await verifyAdminSession(firebaseUser)
      if (!mounted) return

      if (result.errorMessage) {
        setAuthError(result.errorMessage)
        setUser(null)
        setProfile(null)
        setIsLoading(false)
        await firebaseSignOut(auth).catch(() => {})
        return
      }

      setAuthError(null)
      setUser(firebaseUser)
      setProfile(result.profile)
      setIsLoading(false)
    })

    return () => {
      mounted = false
      unsubscribe()
    }
  }, [])

  const signIn = useCallback(async (email: string, password: string) => {
    setAuthError(null)
    await signInWithEmailAndPassword(auth, email.trim(), password)
  }, [])

  const sendResetEmail = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim())
  }, [])

  const signOut = useCallback(async () => {
    setAuthError(null)
    await firebaseSignOut(auth)
  }, [])

  const clearAuthError = useCallback(() => setAuthError(null), [])

  const isAdmin = Boolean(user && profile && profile.role === 'admin')
  const adminName =
    profile?.name || user?.displayName || user?.email || 'Administrator'

  return (
    <AdminAuthContext.Provider
      value={{
        user,
        profile,
        adminName,
        isAdmin,
        isLoading,
        authError,
        signIn,
        sendResetEmail,
        signOut,
        clearAuthError,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  )
}
