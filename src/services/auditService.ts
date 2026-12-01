import {
  addDoc,
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore'
import { db } from '../lib/firebase'
import type { AuditLogDoc } from '../types/models'

const AUDIT_LOGS_COLLECTION = 'auditLogs'

export interface AuditLogInput {
  action: string
  actorUid: string
  actorName: string
  targetType: string
  targetId: string
  details: string
}

/**
 * Records an admin action in `auditLogs`. Fails silently on permission errors
 * so primary CRUD actions remain resilient before audit rules are deployed.
 */
export async function logAdminAction(input: AuditLogInput): Promise<void> {
  try {
    await addDoc(collection(db, AUDIT_LOGS_COLLECTION), {
      ...input,
      createdAt: serverTimestamp(),
    })
  } catch (error) {
    console.warn('Unable to write audit log entry:', error)
  }
}

export function subscribeAuditLogs(
  onData: (logs: AuditLogDoc[]) => void,
  onError: (error: unknown) => void,
  maxCount = 60,
): Unsubscribe {
  const logsQuery = query(
    collection(db, AUDIT_LOGS_COLLECTION),
    orderBy('createdAt', 'desc'),
    limit(maxCount),
  )

  return onSnapshot(
    logsQuery,
    (snapshot) => {
      const items: AuditLogDoc[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data()
        return {
          id: docSnap.id,
          action: typeof data.action === 'string' ? data.action : 'ADMIN_ACTION',
          actorUid: typeof data.actorUid === 'string' ? data.actorUid : '',
          actorName:
            typeof data.actorName === 'string' ? data.actorName : 'Admin',
          targetType:
            typeof data.targetType === 'string' ? data.targetType : '',
          targetId: typeof data.targetId === 'string' ? data.targetId : '',
          details: typeof data.details === 'string' ? data.details : '',
          createdAt: (data.createdAt as Timestamp | undefined) ?? null,
        }
      })
      onData(items)
    },
    onError,
  )
}
