import { Tabs } from 'expo-router/js-tabs'
import type { ColorValue } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useEmployeeId, useFeature, useTeamViewer } from '@/store/auth'
import { colors } from '@/theme'

type Icon = keyof typeof Ionicons.glyphMap

const icon = (name: Icon, focused: Icon) => function TabIcon({ color, focused: f }: { color: ColorValue; focused: boolean }) {
  return <Ionicons name={f ? focused : name} size={23} color={color as string} />
}

/**
 * Bottom tabs: the things people open the app for, plus their profile. Managers and admins get
 * Team in place of Pay (five tabs fit a phone); their payslips stay one tap away under Me / Home.
 */
export default function TabsLayout() {
  const insets = useSafeAreaInsets()
  const payroll = useFeature('payroll')
  const teamViewer = useTeamViewer()
  // A login without an employee record (e.g. the organisation owner) has no own attendance, leave or pay.
  const isEmployee = !!useEmployeeId()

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
      <Tabs.Screen name="team" options={{ title: 'Team', tabBarIcon: icon('people-outline', 'people'), href: teamViewer ? undefined : null }} />
      <Tabs.Screen name="attendance" options={{ title: 'Attendance', tabBarIcon: icon('calendar-outline', 'calendar'), href: isEmployee ? undefined : null }} />
      <Tabs.Screen name="leave" options={{ title: 'Leave', tabBarIcon: icon('airplane-outline', 'airplane'), href: isEmployee ? undefined : null }} />
      <Tabs.Screen name="pay" options={{ title: 'Pay', tabBarIcon: icon('wallet-outline', 'wallet'), href: isEmployee && payroll && !teamViewer ? undefined : null }} />
      <Tabs.Screen name="me" options={{ title: 'Me', tabBarIcon: icon('person-circle-outline', 'person-circle') }} />
    </Tabs>
  )
}
