import { Tabs } from 'expo-router/js-tabs'
import type { ColorValue } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useFeature } from '@/store/auth'
import { colors } from '@/theme'

type Icon = keyof typeof Ionicons.glyphMap

const icon = (name: Icon, focused: Icon) => ({ color, focused: f }: { color: ColorValue; focused: boolean }) =>
  <Ionicons name={f ? focused : name} size={23} color={color as string} />

/** Bottom tabs: the four things people open the app for, plus their profile. */
export default function TabsLayout() {
  const insets = useSafeAreaInsets()
  const payroll = useFeature('payroll')

  return (
    <Tabs screenOptions={{
      headerShown: false,
      tabBarActiveTintColor: colors.brand,
      tabBarInactiveTintColor: colors.textMuted,
      tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      tabBarStyle: { height: 60 + insets.bottom, paddingTop: 6, paddingBottom: insets.bottom + 6, borderTopColor: colors.border, backgroundColor: colors.surface },
      sceneStyle: { backgroundColor: colors.canvas },
    }}>
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: icon('home-outline', 'home') }} />
      <Tabs.Screen name="attendance" options={{ title: 'Attendance', tabBarIcon: icon('calendar-outline', 'calendar') }} />
      <Tabs.Screen name="leave" options={{ title: 'Leave', tabBarIcon: icon('airplane-outline', 'airplane') }} />
      <Tabs.Screen name="pay" options={{ title: 'Pay', tabBarIcon: icon('wallet-outline', 'wallet'), href: payroll ? undefined : null }} />
      <Tabs.Screen name="me" options={{ title: 'Me', tabBarIcon: icon('person-circle-outline', 'person-circle') }} />
    </Tabs>
  )
}
