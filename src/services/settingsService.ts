import {
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore'
import { db } from '../lib/firebase'
import type { AppControlSettings } from '../types/models'
import { logAdminAction } from './auditService'

const SETTINGS_COLLECTION = 'settings'
const APP_CONTROL_DOC_ID = 'appControl'

export const DEFAULT_APP_SETTINGS: AppControlSettings = {
  allowSignup: true,
  enableLateStatus: true,
  attendanceLockHours: 24,
  lowAttendanceThreshold: 75,
  announcement: {
    enabled: false,
    title: '',
    message: '',
  },
}

export function subscribeAppSettings(
  onData: (settings: AppControlSettings) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, SETTINGS_COLLECTION, APP_CONTROL_DOC_ID),
    (snapshot) => {
      if (!snapshot.exists()) {
        onData(DEFAULT_APP_SETTINGS)
        return
      }
      const data = snapshot.data()
      const announcement =
        data.announcement && typeof data.announcement === 'object'
          ? (data.announcement as Partial<AppControlSettings['announcement']>)
          : undefined

      onData({
        allowSignup:
          typeof data.allowSignup === 'boolean' ? data.allowSignup : true,
        enableLateStatus:
          typeof data.enableLateStatus === 'boolean'
            ? data.enableLateStatus
            : true,
        attendanceLockHours:
          typeof data.attendanceLockHours === 'number'
            ? data.attendanceLockHours
            : 24,
        lowAttendanceThreshold:
          typeof data.lowAttendanceThreshold === 'number'
            ? data.lowAttendanceThreshold
            : 75,
        announcement: {
          enabled: Boolean(announcement?.enabled),
          title: typeof announcement?.title === 'string' ? announcement.title : '',
          message:
            typeof announcement?.message === 'string' ? announcement.message : '',
        },
        updatedBy:
          typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
        updatedAt: (data.updatedAt as Timestamp | undefined) ?? null,
      })
    },
    onError,
  )
}

export async function saveAppSettings(
  settings: AppControlSettings,
  adminUid: string,
  adminName: string,
): Promise<void> {
  await setDoc(
    doc(db, SETTINGS_COLLECTION, APP_CONTROL_DOC_ID),
    {
      allowSignup: settings.allowSignup,
      enableLateStatus: settings.enableLateStatus,
      attendanceLockHours: settings.attendanceLockHours,
      lowAttendanceThreshold: settings.lowAttendanceThreshold,
      announcement: {
        enabled: settings.announcement.enabled,
        title: settings.announcement.title.trim(),
        message: settings.announcement.message.trim(),
      },
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )

  await logAdminAction({
    action: 'UPDATE_SETTINGS',
    actorUid: adminUid,
    actorName: adminName,
    targetType: 'settings',
    targetId: APP_CONTROL_DOC_ID,
    details: 'Updated remote app control settings',
  })
}
