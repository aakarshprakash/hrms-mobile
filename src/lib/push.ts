import { Platform } from 'react-native'
import Constants from 'expo-constants'
import { api, APP_VERSION } from '@/api/client'

/**
 * Push notifications through Expo's push service (the server already sends every in-app
 * notification as a push to registered phones).
 *
 * expo-notifications is loaded lazily: a build without its native module (an older dev client)
 * simply has no push instead of crashing. Registration also needs the EAS project id
 * (app.json → extra.eas.projectId, set by `eas init`) and, on Android, the Firebase (FCM)
 * credentials uploaded to EAS -- until then this quietly does nothing.
 */

type NotificationsModule = typeof import('expo-notifications')
let loaded: NotificationsModule | null | undefined
let registeredToken: string | null = null

async function notificationsModule(): Promise<NotificationsModule | null> {
  if (loaded !== undefined) return loaded
  try {
    loaded = await import('expo-notifications')
    loaded.setNotificationHandler({
      handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
    })
  } catch {
    loaded = null
  }
  return loaded
}

function projectId(): string | undefined {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined
  return extra?.eas?.projectId ?? (Constants as unknown as { easConfig?: { projectId?: string } }).easConfig?.projectId
}

/** Ask once, get this phone's push token, and tell the server it belongs to the signed-in person. */
export async function registerForPush(): Promise<void> {
  const N = await notificationsModule()
  const id = projectId()
  if (!N || !id) return
  try {
    if (Platform.OS === 'android') {
      await N.setNotificationChannelAsync('default', { name: 'PeopleNex', importance: N.AndroidImportance.HIGH, vibrationPattern: [0, 200, 120, 200] })
    }
    let { status } = await N.getPermissionsAsync()
    if (status !== 'granted') status = (await N.requestPermissionsAsync()).status
    if (status !== 'granted') return

    const { data: token } = await N.getExpoPushTokenAsync({ projectId: id })
    await api.post('/me/devices', {
      token,
      platform: Platform.OS === 'ios' ? 'ios' : 'android',
      device_name: Constants.deviceName ?? `${Platform.OS} ${Platform.Version}`,
      app_version: APP_VERSION,
    })
    registeredToken = token
  } catch {
    // No Google Play services, no FCM credentials yet, offline… push just stays off.
  }
}

/** Before signing out: stop pushes to this phone for the person leaving. */
export async function unregisterPush(): Promise<void> {
  if (!registeredToken) return
  const token = registeredToken
  registeredToken = null
  await api.delete('/me/devices', { data: { token } }).catch(() => {})
}

/** Tapping a push opens the right screen (also for the push that launched the app). Returns the unsubscribe. */
export async function onPushOpened(open: (data: { event?: string; link?: string }) => void): Promise<() => void> {
  const N = await notificationsModule()
  if (!N) return () => {}
  const last = await N.getLastNotificationResponseAsync().catch(() => null)
  if (last) open(last.notification.request.content.data as { event?: string })
  const sub = N.addNotificationResponseReceivedListener((r) => open(r.notification.request.content.data as { event?: string }))
  return () => sub.remove()
}
