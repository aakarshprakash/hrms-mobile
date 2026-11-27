import { useEffect } from 'react'
import { Stack, SplashScreen } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { QueryClientProvider } from '@tanstack/react-query'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { queryClient } from '@/lib/queryClient'
import { useAuth } from '@/store/auth'
import { colors } from '@/theme'

void SplashScreen.preventAutoHideAsync()

/**
 * Root: providers and the three app states. Routes are guarded rather than
 * redirected, so signing out (or the server closing the app) swaps the
 * whole stack at once and nothing behind it stays mounted.
 */
export default function RootLayout() {
  const status = useAuth((s) => s.status)
  const blocked = useAuth((s) => s.blocked)
  const boot = useAuth((s) => s.boot)

  useEffect(() => { void boot() }, [boot])
  useEffect(() => { if (status !== 'booting') SplashScreen.hide() }, [status])

  if (status === 'booting') return null

  const signedIn = status === 'signedIn'

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <StatusBar style="dark" />
        <Stack screenOptions={{
          headerShadowVisible: false,
          headerStyle: { backgroundColor: colors.canvas },
          headerTitleStyle: { fontWeight: '700', color: colors.text },
          headerTintColor: colors.text,
          contentStyle: { backgroundColor: colors.canvas },
          animation: 'slide_from_right',
        }}>
          <Stack.Protected guard={!!blocked}>
            <Stack.Screen name="blocked" options={{ headerShown: false, animation: 'fade' }} />
          </Stack.Protected>
          <Stack.Protected guard={!blocked && !signedIn}>
            <Stack.Screen name="login" options={{ headerShown: false, animation: 'fade' }} />
          </Stack.Protected>
          <Stack.Protected guard={!blocked && signedIn}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false, animation: 'fade' }} />
            <Stack.Screen name="leave/apply" options={{ title: 'Apply for leave', presentation: 'modal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="attendance/regularize" options={{ title: 'Attendance correction', presentation: 'modal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="payslip/[id]" options={{ title: 'Payslip' }} />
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
