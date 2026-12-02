import { FirebaseError } from 'firebase/app'
import type { Timestamp } from 'firebase/firestore'

const FIREBASE_ERROR_MESSAGES: Record<string, string> = {
  'auth/invalid-email': 'Please enter a valid email address.',
  'auth/user-disabled':
    'This account has been disabled. Contact a system administrator.',
  'auth/user-not-found': 'No account was found with this email address.',
  'auth/wrong-password': 'Incorrect password. Please try again.',
  'auth/invalid-credential':
    'Invalid email or password. Please check your credentials.',
  'auth/email-already-in-use':
    'An account with this email address already exists.',
  'auth/weak-password':
    'Password is too weak. Please use at least 6 characters.',
  'auth/too-many-requests':
    'Too many attempts. Please wait a moment and try again.',
  'auth/network-request-failed':
    'Network error. Please check your internet connection.',
  'permission-denied':
    'Database permission denied. Ensure your account has admin privileges and Firestore rules allow admin access.',
  unavailable: 'Firestore service is temporarily unavailable. Please try again.',
  'not-found': 'Requested record was not found in Cloud Firestore.',
  'failed-precondition':
    'Cloud Firestore index or precondition required. Check your browser console for the index creation link.',
}

/**
 * Converts a Firebase Auth or Firestore error into a readable UI message.
 */
export function getFirebaseErrorMessage(error: unknown): string {
  if (error instanceof FirebaseError) {
    const normalizedCode = error.code.replace(/^firestore\//, '')
    return (
      FIREBASE_ERROR_MESSAGES[error.code] ??
      FIREBASE_ERROR_MESSAGES[normalizedCode] ??
      error.message
    )
  }

  if (error instanceof Error && error.message) {
    return error.message
  }

  return 'An unexpected error occurred. Please try again.'
}

/**
 * Natural string comparator so "Class 2" sorts before "Class 10".
 */
const naturalCollator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: 'base',
})

export function compareNatural(a: string, b: string): number {
  return naturalCollator.compare(a.trim(), b.trim())
}

/**
 * Normalizes a class tab label like "class1" or "class  1" -> "Class 1" if desired,
 * while preserving deliberate custom names cleanly.
 */
export function normalizeClassName(value: string): string {
  const collapsed = value.trim().replace(/\s+/g, ' ')
  const classNumberMatch = collapsed.match(/^class\s*(\d+)(.*)$/i)
  if (classNumberMatch) {
    const [, digits, rest] = classNumberMatch
    const suffix = rest.trim()
    return suffix ? `Class ${digits} ${suffix}` : `Class ${digits}`
  }
  return collapsed
}

/**
 * Converts a label into a URL/Firestore-safe slug.
 */
export function toSlug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/**
 * Builds a readable Firestore document ID such as "class-1-physics" or "class-1-a-physics".
 */
export function buildClassDocId(
  name: string,
  subject: string,
  section: string,
): string {
  const parts = [toSlug(name), toSlug(section), toSlug(subject)].filter(Boolean)
  return parts.join('-') || `class-${Date.now()}`
}

/**
 * Returns local calendar date in YYYY-MM-DD format (avoids UTC midnight shift).
 */
export function getTodayDateKey(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * Formats a Firestore Timestamp into a compact localized date/time string.
 */
export function formatTimestamp(ts: Timestamp | null | undefined): string {
  if (!ts) return '—'
  return ts.toDate().toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

/**
 * Triggers a browser download for a CSV string.
 */
export function downloadCsv(filename: string, rows: string[][]): void {
  const escapeCell = (cell: string) => `"${cell.replace(/"/g, '""')}"`
  const csvContent = rows
    .map((row) => row.map((cell) => escapeCell(String(cell ?? ''))).join(','))
    .join('\n')
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  document.body.removeChild(anchor)
  URL.revokeObjectURL(url)
}
