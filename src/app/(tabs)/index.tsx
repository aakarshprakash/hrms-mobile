import { Pressable, StyleSheet, View } from 'react-native'
import { router } from 'expo-router'
import { useQueries, useQueryClient } from '@tanstack/react-query'
import { Ionicons } from '@expo/vector-icons'
import { announcements, approvals, leave, notifications, queryKeys } from '@/api/endpoints'
import { useAuth, useCan, useEmployeeId } from '@/store/auth'
import { PunchCard } from '@/components/PunchCard'
import { Avatar, Badge, Card, Empty, IconTile, Row, Screen, SectionHeader, Text, type IconName } from '@/components/ui'
import { colors, font, radius, space, type Tone } from '@/theme'
import { days, greeting, relative, titleCase } from '@/lib/format'

export default function HomeScreen() {
  const qc = useQueryClient()
  const session = useAuth((s) => s.session)
  const employeeId = useEmployeeId()
  const can = useCan()
  const approver = can('leaves.approve')
  const year = new Date().getFullYear()

  const [balances, approvalCount, unread, feed] = useQueries({
    queries: [
      { queryKey: queryKeys.balances(employeeId ?? 0, year), queryFn: () => leave.balances(employeeId!, year), enabled: !!employeeId },
      { queryKey: queryKeys.approvalsCount, queryFn: approvals.count, enabled: approver, refetchInterval: 60_000 },
      { queryKey: queryKeys.unread, queryFn: notifications.unread, refetchInterval: 60_000 },
      { queryKey: queryKeys.announcements, queryFn: announcements.feed },
    ],
  })

  const refreshing = [balances, approvalCount, unread, feed].some((q) => q.isRefetching)
  const refresh = () => { void qc.invalidateQueries() }

  const firstName = titleCase(session?.user.employee?.first_name ?? session?.user.name.split(' ')[0] ?? '')
  const leaveLeft = (balances.data ?? []).reduce((sum, b) => sum + Number(b.balance || 0), 0)
  const pendingApprovals = approvalCount.data?.total ?? 0
  const latest = (feed.data?.data ?? []).slice(0, 3)

  const actions: { icon: IconName; label: string; tone: Tone; onPress: () => void; badge?: number }[] = [
    { icon: 'airplane-outline', label: 'Apply leave', tone: 'violet', onPress: () => router.push('/leave/apply') },
    { icon: 'create-outline', label: 'Correction', tone: 'warning', onPress: () => router.push('/attendance/regularize') },
    ...(approver ? [{ icon: 'checkmark-done-outline' as IconName, label: 'Approvals', tone: 'success' as Tone, onPress: () => router.push('/approvals'), badge: pendingApprovals }] : []),
    { icon: 'sunny-outline', label: 'Holidays', tone: 'brand', onPress: () => router.push('/holidays') },
  ]

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row gap={space.md} style={{ flex: 1 }}>
          <Avatar name={session?.user.name} size={46} />
          <View style={{ flex: 1 }}>
            <Text variant="caption">{greeting()}</Text>
            <Text variant="heading" numberOfLines={1}>{firstName}</Text>
          </View>
        </Row>
        <Pressable onPress={() => router.push('/notifications')} hitSlop={8} style={styles.bell} accessibilityLabel="Notifications">
          <Ionicons name="notifications-outline" size={22} color={colors.text} />
          {!!unread.data && <View style={styles.dot}><Text style={styles.dotText}>{unread.data > 9 ? '9+' : unread.data}</Text></View>}
        </Pressable>
      </Row>

      {employeeId ? <PunchCard employeeId={employeeId} /> : (
        <Card><Empty icon="person-outline" title="No employee profile" text="Your account isn’t linked to an employee record yet, so punching and leave aren’t available. Ask your HR team." /></Card>
      )}

      <Row gap={space.md}>
        <Card style={{ flex: 1 }}>
          <Text variant="caption">Leave balance</Text>
          <Text style={styles.big}>{balances.isLoading ? '…' : days(leaveLeft)}</Text>
          <Text variant="muted">left this year</Text>
        </Card>
        {approver ? (
          <Pressable style={{ flex: 1 }} onPress={() => router.push('/approvals')}>
            <Card style={{ flex: 1 }}>
              <Text variant="caption">Waiting for you</Text>
              <Text style={[styles.big, pendingApprovals > 0 && { color: colors.warning }]}>{pendingApprovals}</Text>
              <Text variant="muted">{pendingApprovals === 1 ? 'request' : 'requests'} to review</Text>
            </Card>
          </Pressable>
        ) : (
          <Pressable style={{ flex: 1 }} onPress={() => router.push('/announcements')}>
            <Card style={{ flex: 1 }}>
              <Text variant="caption">Announcements</Text>
              <Text style={styles.big}>{feed.data?.unread ?? 0}</Text>
              <Text variant="muted">unread</Text>
            </Card>
          </Pressable>
        )}
      </Row>

      <View style={styles.actions}>
        {actions.map((a) => (
          <Pressable key={a.label} onPress={a.onPress} style={({ pressed }) => [styles.action, pressed && { opacity: 0.7 }]}>
            <View>
              <IconTile icon={a.icon} tone={a.tone} size={50} />
              {!!a.badge && <View style={[styles.dot, { right: -4, top: -4 }]}><Text style={styles.dotText}>{a.badge > 9 ? '9+' : a.badge}</Text></View>}
            </View>
            <Text variant="caption" style={{ fontWeight: '600', color: colors.text }} numberOfLines={1}>{a.label}</Text>
          </Pressable>
        ))}
      </View>

      <SectionHeader title="Announcements" action={latest.length ? 'See all' : undefined} onAction={() => router.push('/announcements')} />
      <Card padded={false}>
        {latest.length === 0 ? <Empty icon="megaphone-outline" title="Nothing new" text="Company news and notices show up here." /> : latest.map((a, i) => (
          <Pressable key={a.id} onPress={() => router.push('/announcements')} style={[styles.news, i > 0 && styles.newsBorder]}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Row gap={6} style={{ flex: 1 }}>
                {!a.read_at && <View style={styles.unread} />}
                <Text variant="body" style={{ fontWeight: '700', flex: 1 }} numberOfLines={1}>{a.title}</Text>
              </Row>
              {a.pinned && <Badge label="Pinned" tone="brand" icon="pin" />}
            </Row>
            <Text variant="caption" numberOfLines={2}>{a.body.replace(/<[^>]+>/g, '')}</Text>
            {a.published_at && <Text variant="muted" style={{ fontSize: font.xs }}>{relative(a.published_at)}{a.author ? ` · ${a.author}` : ''}</Text>}
          </Pressable>
        ))}
      </Card>
    </Screen>
  )
}

const styles = StyleSheet.create({
  bell: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  dot: { position: 'absolute', right: 4, top: 4, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, borderWidth: 2, borderColor: colors.surface },
  dotText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  big: { fontSize: font.xl, fontWeight: '800', color: colors.text, marginTop: 4 },
  actions: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: colors.surface, borderRadius: radius.lg, paddingVertical: space.lg, paddingHorizontal: space.sm, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  action: { flex: 1, alignItems: 'center', gap: 8 },
  news: { padding: space.lg, gap: 4 },
  newsBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  unread: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.brand },
})
