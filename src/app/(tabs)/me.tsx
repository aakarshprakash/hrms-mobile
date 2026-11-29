import { Alert, Linking, View } from 'react-native'
import { router } from 'expo-router'
import Constants from 'expo-constants'
import { useAuth, useCan, useFeature, useRoleLabel, useTeamViewer } from '@/store/auth'
import { APP_VERSION } from '@/api/client'
import { Avatar, Badge, Card, Divider, ListItem, Row, Screen, Text } from '@/components/ui'
import { colors, space } from '@/theme'
import { employeeName, formatDay, titleCase } from '@/lib/format'

/** Profile, shortcuts and sign-out. */
export default function MeScreen() {
  const session = useAuth((s) => s.session)
  const signOut = useAuth((s) => s.signOut)
  const can = useCan()
  const role = useRoleLabel()
  const teamViewer = useTeamViewer()
  const payroll = useFeature('payroll')
  const user = session?.user
  const e = user?.employee
  const support = (Constants.expoConfig?.extra?.supportEmail as string | undefined) ?? 'support@peoplenex.online'

  const confirmSignOut = () => Alert.alert('Sign out?', 'You’ll need your email and password to sign in again.', [
    { text: 'Cancel', style: 'cancel' }, { text: 'Sign out', style: 'destructive', onPress: () => void signOut() },
  ])

  const details: [string, string | null | undefined][] = [
    ['Employee code', e?.employee_code],
    ['Department', e?.department?.name],
    ['Designation', e?.designation?.title],
    ['Branch', e?.branch?.name ?? user?.branch?.name],
    ['Email', user?.email],
    ['Phone', e?.phone ?? user?.phone],
    ['Joined', e?.date_of_joining ? formatDay(e.date_of_joining) : null],
  ]

  return (
    <Screen>
      <Text variant="title">Me</Text>
      <Card style={{ alignItems: 'center', gap: 8, paddingVertical: space.xl }}>
        <Avatar name={user?.name} size={76} />
        <Text variant="heading">{employeeName(e) || titleCase(user?.name)}</Text>
        <Text variant="caption">{session?.company?.name}</Text>
        <Row>
          {role && <Badge label={role} tone="brand" icon="shield-checkmark" />}
          {can('leaves.approve') && <Badge label="Approver" tone="success" icon="checkmark-done" />}
        </Row>
      </Card>

      <Card padded={false}>
        {details.filter(([, v]) => !!v).map(([label, value], i) => (
          <View key={label}>
            {i > 0 && <Divider />}
            <Row style={{ paddingHorizontal: space.lg, paddingVertical: 12, justifyContent: 'space-between' }}>
              <Text variant="caption">{label}</Text>
              <Text variant="body" style={{ fontWeight: '600', flexShrink: 1, textAlign: 'right' }} numberOfLines={1}>{value}</Text>
            </Row>
          </View>
        ))}
      </Card>

      <Card padded={false}>
        {teamViewer && payroll && !!user?.employee_id && (
          <><ListItem icon="wallet-outline" title="My payslips" tone="success" onPress={() => router.push('/payslips')} /><Divider /></>
        )}
        {payroll && !!user?.employee_id && (
          <><ListItem icon="cash-outline" title="Salary advance" subtitle="Ask for part of your salary early" tone="success" onPress={() => router.push('/advances')} /><Divider /></>
        )}
        <ListItem icon="notifications-outline" title="Notifications" onPress={() => router.push('/notifications')} />
        <Divider />
        <ListItem icon="megaphone-outline" title="Announcements" tone="violet" onPress={() => router.push('/announcements')} />
        <Divider />
        <ListItem icon="sunny-outline" title="Holidays" tone="warning" onPress={() => router.push('/holidays')} />
        {can('leaves.approve') && (<><Divider /><ListItem icon="checkmark-done-outline" title="Approvals" tone="success" onPress={() => router.push('/approvals')} /></>)}
      </Card>

      <Card padded={false}>
        <ListItem icon="key-outline" title="Change password" tone="neutral" onPress={() => router.push('/change-password')} />
        <Divider />
        {!!user?.employee_id && (
          <><ListItem icon="keypad-outline" title="Punch PIN" subtitle="For the shop punch device" tone="neutral" onPress={() => router.push('/punch-pin')} /><Divider /></>
        )}
        <ListItem icon="help-buoy-outline" title="Help & support" subtitle={support} tone="neutral" onPress={() => Linking.openURL(`mailto:${support}`)} />
        <Divider />
        <ListItem icon="log-out-outline" title="Sign out" tone="danger" onPress={confirmSignOut} chevron={false} />
      </Card>

      <Text variant="muted" style={{ textAlign: 'center', color: colors.textMuted }}>PeopleNex v{APP_VERSION} · by Sysnac</Text>
    </Screen>
  )
}
