import { Pressable, StyleSheet, View } from 'react-native'
import { router } from 'expo-router'
import { useQueries, useQueryClient } from '@tanstack/react-query'
import { Ionicons } from '@expo/vector-icons'
import { advances, announcements, approvals, coverage, leave, notifications, queryKeys, team } from '@/api/endpoints'
import { useAuth, useCan, useEmployeeId, useFeature, useTeamViewer } from '@/store/auth'
import { PunchCard } from '@/components/PunchCard'
import { TeamTodayCard } from '@/components/TeamTodayCard'
import { Avatar, Badge, Banner, Card, Empty, IconTile, Row, Screen, SectionHeader, Text, type IconName } from '@/components/ui'
import { colors, font, radius, space, type Tone } from '@/theme'
import { days, greeting, relative, titleCase } from '@/lib/format'

const plain = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()

export default function HomeScreen() {
  const qc = useQueryClient()
  const session = useAuth((s) => s.session)
  const employeeId = useEmployeeId()
  const can = useCan()
  const approver = can('leaves.approve')
  const teamViewer = useTeamViewer()
  const payroll = useFeature('payroll')
  const year = new Date().getFullYear()

  const payrollManager = !!session?.user.is_tenant_admin || !!session?.user.permissions.includes('payroll.manage')

  const [balances, approvalCount, unread, feed, teamDay, staffing, advanceQueue] = useQueries({
    queries: [
      { queryKey: queryKeys.balances(employeeId ?? 0, year), queryFn: () => leave.balances(employeeId!, year), enabled: !!employeeId },
      { queryKey: queryKeys.approvalsCount, queryFn: approvals.count, enabled: approver, refetchInterval: 60_000 },
      { queryKey: queryKeys.unread, queryFn: notifications.unread, refetchInterval: 60_000 },
      { queryKey: queryKeys.announcements, queryFn: announcements.feed },
      { queryKey: queryKeys.teamSummary, queryFn: () => team.today({ summary: true }), enabled: teamViewer, refetchInterval: 2 * 60_000 },
      // Same key as the Team tab's staffing card, so the two share one request.
      { queryKey: queryKeys.coverageToday(null), queryFn: () => coverage.today(null), enabled: teamViewer, refetchInterval: 2 * 60_000 },
      // Same key as the Approvals "Advance" tab.
      { queryKey: queryKeys.pendingAdvances, queryFn: () => advances.list({ status: 'pending' }), enabled: payrollManager && payroll, refetchInterval: 2 * 60_000 },
    ],
  })
  const ruled = (staffing.data?.teams ?? []).filter((t) => t.min_present !== null)
  const shortTeams = ruled.filter((t) => t.status === 'short').map((t) => t.name)
  const atRiskTeams = ruled.filter((t) => t.status === 'at_risk').map((t) => t.name)

  const refreshing = [balances, approvalCount, unread, feed, teamDay, staffing, advanceQueue].some((q) => q.isRefetching)
  const refresh = () => { void qc.invalidateQueries() }

  const firstName = titleCase(session?.user.employee?.first_name ?? session?.user.name.split(' ')[0] ?? '')
  // An overdrawn type (negative balance) doesn't eat into the others.
  const leaveLeft = (balances.data ?? []).reduce((sum, b) => sum + Math.max(0, Number(b.balance) || 0), 0)
  const pendingApprovals = (approvalCount.data?.total ?? 0) + (advanceQueue.data?.data.length ?? 0)
  // Admins and HR rarely hold a step themselves; show what they could step in on.
  const standIns = Math.max(0, (approvalCount.data?.all ?? 0) - pendingApprovals)
  const latest = (feed.data?.data ?? []).slice(0, 3)

  const actions: { icon: IconName; label: string; tone: Tone; onPress: () => void }[] = [
    ...(employeeId ? [
      { icon: 'airplane-outline' as IconName, label: 'Apply leave', tone: 'violet' as Tone, onPress: () => router.push('/leave/apply') },
      { icon: 'create-outline' as IconName, label: 'Correction', tone: 'warning' as Tone, onPress: () => router.push('/attendance/regularize') },
    ] : []),
    ...(employeeId && payroll ? [{ icon: 'wallet-outline' as IconName, label: 'Payslips', tone: 'success' as Tone, onPress: () => router.push(teamViewer ? '/payslips' : '/pay') }] : []),
    // A salary advance is what shop staff ask for most; Holidays is still under Me.
    employeeId && payroll
      ? { icon: 'cash-outline' as IconName, label: 'Advance', tone: 'brand' as Tone, onPress: () => router.push('/advances') }
      : { icon: 'sunny-outline' as IconName, label: 'Holidays', tone: 'brand' as Tone, onPress: () => router.push('/holidays') },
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

      {employeeId ? <PunchCard employeeId={employeeId} /> : teamViewer ? (
        <Banner tone="brand" text="Your login isn’t linked to an employee record, so punching and leave are off. Your team’s day is below." />
      ) : (
        <Card><Empty icon="person-outline" title="No employee profile" text="Your account isn’t linked to an employee record yet, so punching and leave aren’t available. Ask your HR team." /></Card>
      )}

      {teamViewer && <TeamTodayCard counts={teamDay.data?.counts} loading={teamDay.isLoading} short={shortTeams} atRisk={atRiskTeams} />}

      <Row gap={space.md}>
        {employeeId && (
          <Pressable style={{ flex: 1 }} onPress={() => router.push('/leave')} accessibilityRole="button">
            <Card style={{ flex: 1 }}>
              <Text variant="caption">Leave balance</Text>
              <Text style={styles.big}>{balances.isLoading ? '…' : days(leaveLeft)}</Text>
              <Text variant="muted">left this year</Text>
            </Card>
          </Pressable>
        )}
        {approver ? (
          <Pressable style={{ flex: 1 }} onPress={() => router.push('/approvals')} accessibilityRole="button">
            <Card style={{ flex: 1 }}>
              <Text variant="caption">Waiting for you</Text>
              <Text style={[styles.big, pendingApprovals > 0 && { color: colors.warning }]}>{approvalCount.isLoading ? '…' : pendingApprovals}</Text>
              <Text variant="muted">{pendingApprovals === 1 ? 'request' : 'requests'} to review{standIns > 0 ? ` · ${standIns} more you can act on` : ''}</Text>
            </Card>
          </Pressable>
        ) : (
          <Pressable style={{ flex: 1 }} onPress={() => router.push('/announcements')} accessibilityRole="button">
            <Card style={{ flex: 1 }}>
              <Text variant="caption">Announcements</Text>
              <Text style={styles.big}>{feed.data?.unread ?? 0}</Text>
              <Text variant="muted">unread</Text>
            </Card>
          </Pressable>
        )}
      </Row>

      {/* A login without an employee record has only Holidays here, which Me already lists. */}
      {actions.length > 1 && (
        <View style={styles.actions}>
          {actions.map((a) => (
            <Pressable key={a.label} onPress={a.onPress} style={({ pressed }) => [styles.action, pressed && { opacity: 0.7 }]} accessibilityRole="button">
              <IconTile icon={a.icon} tone={a.tone} size={50} />
              <Text variant="caption" style={{ fontWeight: '600', color: colors.text }} numberOfLines={1}>{a.label}</Text>
            </Pressable>
          ))}
        </View>
      )}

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
            <Text variant="caption" numberOfLines={2}>{plain(a.body)}</Text>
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
  actions: { flexDirection: 'row', justifyContent: 'space-around', backgroundColor: colors.surface, borderRadius: radius.lg, paddingVertical: space.lg, paddingHorizontal: space.sm, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  action: { flex: 1, maxWidth: 96, alignItems: 'center', gap: 8 },
  news: { padding: space.lg, gap: 4 },
  newsBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  unread: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.brand },
})
