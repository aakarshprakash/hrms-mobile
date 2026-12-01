import { useEffect } from 'react'
import { Stack, SplashScreen, router, type Href } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { QueryClientProvider } from '@tanstack/react-query'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { queryClient } from '@/lib/queryClient'
import { useAuth } from '@/store/auth'
import { useKiosk } from '@/store/kiosk'
import { onPushOpened, registerForPush } from '@/lib/push'
import { targetContext, targetFor } from '@/lib/notificationTargets'
import { colors } from '@/theme'

void SplashScreen.preventAutoHideAsync()

/**
 * Root: providers and the app's states. Routes are guarded rather than
 * redirected, so signing out (or the server closing the app) swaps the
 * whole stack at once and nothing behind it stays mounted.
 *
 *   blocked → the server closed the app (or offline at launch)
 *   kiosk   → this phone is the shop punch device (no personal sign-in)
 *   login   → signed out
 *   tabs…   → signed in
 */
export default function RootLayout() {
  const status = useAuth((s) => s.status)
  const blocked = useAuth((s) => s.blocked)
  const boot = useAuth((s) => s.boot)
  const kioskReady = useKiosk((s) => s.ready)
  const kioskToken = useKiosk((s) => s.token)
  const loadKiosk = useKiosk((s) => s.load)

  useEffect(() => { void loadKiosk() }, [loadKiosk])
  // A shop device never restores a personal session.
  useEffect(() => { if (kioskReady && !kioskToken) void boot() }, [boot, kioskReady, kioskToken])
  useEffect(() => { if (kioskReady && (kioskToken || status !== 'booting')) SplashScreen.hide() }, [kioskReady, kioskToken, status])

  const signedIn = status === 'signedIn'

  // Phone notifications once signed in; tapping one opens the matching screen.
  useEffect(() => {
    if (!signedIn) return
    void registerForPush()
    let stop = () => {}
    void onPushOpened((data) => {
      const target = data.event ? targetFor(data.event, targetContext(useAuth.getState().session)) : null
      if (target) router.push(target as Href)
    }).then((unsubscribe) => { stop = unsubscribe })
    return () => stop()
  }, [signedIn])

  if (!kioskReady || (!kioskToken && status === 'booting')) return null
  const kiosk = !!kioskToken && !signedIn

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <StatusBar style={kiosk ? 'light' : 'dark'} />
        <Stack screenOptions={{
          headerShadowVisible: false,
          headerStyle: { backgroundColor: colors.canvas },
          headerTitleStyle: { fontWeight: '700', color: colors.text },
          headerTintColor: colors.text,
          contentStyle: { backgroundColor: colors.canvas },
          animation: 'slide_from_right',
        }}>
          <Stack.Protected guard={kiosk}>
            <Stack.Screen name="kiosk" options={{ headerShown: false, animation: 'fade' }} />
          </Stack.Protected>
          <Stack.Protected guard={!kiosk && !!blocked}>
            <Stack.Screen name="blocked" options={{ headerShown: false, animation: 'fade' }} />
          </Stack.Protected>
          <Stack.Protected guard={!kiosk && !blocked && !signedIn}>
            <Stack.Screen name="login" options={{ headerShown: false, animation: 'fade' }} />
            <Stack.Screen name="kiosk-setup" options={{ title: 'Shop punch device', presentation: 'modal', animation: 'slide_from_bottom' }} />
          </Stack.Protected>
          <Stack.Protected guard={!kiosk && !blocked && signedIn}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false, animation: 'fade' }} />
            <Stack.Screen name="leave/apply" options={{ title: 'Apply for leave', presentation: 'modal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="attendance/regularize" options={{ title: 'Attendance correction', presentation: 'modal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="payslip/[id]" options={{ title: 'Payslip' }} />
            <Stack.Screen name="payslips" options={{ title: 'Payslips' }} />
            <Stack.Screen name="advances" options={{ title: 'Salary advance' }} />
            <Stack.Screen name="punch-pin" options={{ title: 'Punch PIN', presentation: 'modal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="approvals" options={{ title: 'Approvals' }} />
            <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
            <Stack.Screen name="announcements" options={{ title: 'Announcements' }} />
            <Stack.Screen name="holidays" options={{ title: 'Holidays' }} />
            <Stack.Screen name="change-password" options={{ title: 'Change password', presentation: 'modal', animation: 'slide_from_bottom' }} />
          </Stack.Protected>
        </Stack>
      </QueryClientProvider>
    </SafeAreaProvider>
  )
}
