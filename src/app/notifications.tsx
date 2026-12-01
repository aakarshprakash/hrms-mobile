import { useEffect, useMemo } from 'react'
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native'
import { router, Stack, type Href } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useAuth } from '@/store/auth'
import { targetContext, targetFor } from '@/lib/notificationTargets'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { notifications, queryKeys } from '@/api/endpoints'
import { errorMessage } from '@/api/client'
import { Banner, Card, Empty, IconTile, Text, type IconName, ListSkeleton } from '@/components/ui'
import { colors, font, radius, space, type Tone } from '@/theme'
import { relative } from '@/lib/format'

const ICONS: [RegExp, IconName, Tone][] = [
  [/coverage/, 'people-outline', 'danger'],
  [/daily_summary/, 'stats-chart-outline', 'brand'],
  [/advance/, 'cash-outline', 'success'],
  [/leave/, 'airplane-outline', 'violet'],
  [/payslip|payroll|salary/, 'wallet-outline', 'success'],
  [/attendance|regulari|punch|late/, 'time-outline', 'warning'],
  [/overtime/, 'hourglass-outline', 'brand'],
  [/announce/, 'megaphone-outline', 'brand'],
]

function iconFor(event: string): [IconName, Tone] {
  const hit = ICONS.find(([re]) => re.test(event))
  return hit ? [hit[1], hit[2]] : ['notifications-outline', 'neutral']
}

export default function NotificationsScreen() {
  const qc = useQueryClient()
  const session = useAuth((s) => s.session)
  const opts = useMemo(() => targetContext(session), [session])
  const { data, isLoading, error, refetch, isRefetching } = useQuery({ queryKey: queryKeys.notifications, queryFn: () => notifications.list().then((r) => r.data) })
  const readAll = useMutation({
    mutationFn: notifications.readAll,
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['notifications'] }) },
  })
  const hasUnread = (data ?? []).some((n) => !n.read_at)

  // Opening the list counts as reading it, after a moment so the unread dots are seen first.
  useEffect(() => {
    if (!hasUnread) return
    const t = setTimeout(() => readAll.mutate(), 2500)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasUnread])

  return (
    <>
      <Stack.Screen options={{
        headerRight: () => hasUnread ? (
          <Pressable onPress={() => readAll.mutate()} hitSlop={8}><Text style={{ color: colors.brand, fontWeight: '700', fontSize: font.sm }}>Mark all read</Text></Pressable>
        ) : null,
      }} />
      <FlatList
        style={{ backgroundColor: colors.canvas }}
        data={data ?? []}
        keyExtractor={(n) => n.id}
        renderItem={({ item }) => {
          const [icon, tone] = iconFor(item.event)
          const target = targetFor(item.event, opts)
          return (
            <Pressable
              disabled={!target}
              onPress={() => {
                if (!item.read_at) void notifications.read(item.id).catch(() => null)
                if (target) router.push(target as Href)
              }}
              style={[styles.row, !item.read_at && { backgroundColor: colors.brandSoft, borderColor: '#bfdbfe' }]}>
              <IconTile icon={icon} tone={tone} size={38} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="body" style={{ fontWeight: '700' }}>{item.title}</Text>
                {!!item.body && <Text variant="caption">{item.body}</Text>}
                <Text variant="muted" style={{ fontSize: font.xs }}>{relative(item.created_at)}</Text>
              </View>
              {target && <Ionicons name="chevron-forward" size={18} color={colors.textMuted} style={{ alignSelf: 'center' }} />}
            </Pressable>
          )
        }}
        ListHeaderComponent={error ? <View style={{ marginBottom: space.md }}><Banner text={errorMessage(error)} /></View> : undefined}
        ListEmptyComponent={isLoading ? <ListSkeleton /> : <Card><Empty icon="notifications-off-outline" title="No notifications" text="Approvals, payslips and reminders show up here." /></Card>}
        ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
        contentContainerStyle={{ padding: space.lg, paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} colors={[colors.brand]} />}
      />
    </>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.md, backgroundColor: colors.surface, borderRadius: radius.md, padding: space.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
})
