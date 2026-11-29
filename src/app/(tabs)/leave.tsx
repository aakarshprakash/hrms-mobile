import { memo, useMemo } from 'react'
import { Alert, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Ionicons } from '@expo/vector-icons'
import { leave, queryKeys } from '@/api/endpoints'
import { errorMessage } from '@/api/client'
import type { Leave, LeaveBalance } from '@/api/types'
import { useEmployeeId } from '@/store/auth'
import { Banner, Button, Card, Empty, Loading, Row, SectionHeader, StatusBadge, Text, ListSkeleton, Skeleton } from '@/components/ui'
import { colors, font, radius, space } from '@/theme'
import { days, formatDay } from '@/lib/format'

const PALETTE = ['#2563eb', '#7c3aed', '#059669', '#d97706', '#db2777', '#0891b2']

function BalanceCard({ b, i }: { b: LeaveBalance; i: number }) {
  const type = b.leave_type ?? (b as unknown as { leaveType?: LeaveBalance['leave_type'] }).leaveType
  const color = type?.color ?? PALETTE[i % PALETTE.length]
  const allocated = Number(b.allocated) || 0
  const used = Number(b.used) || 0
  const pct = allocated > 0 ? Math.min(100, (used / allocated) * 100) : 0
  return (
    <View style={styles.balance}>
      <Row gap={6}>
        <View style={[styles.swatch, { backgroundColor: color }]} />
        <Text variant="caption" numberOfLines={1} style={{ flex: 1, fontWeight: '600' }}>{type?.name ?? 'Leave'}</Text>
      </Row>
      <Text style={{ fontSize: 26, fontWeight: '800', color: colors.text }}>{Number(b.balance)}</Text>
      <Text variant="muted" style={{ fontSize: font.xs }}>of {allocated} · {used} used</Text>
      <View style={styles.track}><View style={[styles.fill, { width: `${pct}%`, backgroundColor: color }]} /></View>
    </View>
  )
}

const LeaveRow = memo(function LeaveRow({ item, onCancel, cancelling }: { item: Leave; onCancel: (l: Leave) => void; cancelling: boolean }) {
  const type = item.leave_type ?? item.leaveType
  const range = item.start_date === item.end_date ? formatDay(item.start_date) : `${formatDay(item.start_date, { day: 'numeric', month: 'short' })} – ${formatDay(item.end_date)}`
  return (
    <View style={styles.row}>
      <View style={{ flex: 1, gap: 4 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text variant="body" style={{ fontWeight: '700' }}>{type?.name ?? 'Leave'}</Text>
          <StatusBadge status={item.status} />
        </Row>
        <Text variant="caption">{range} · {days(item.days)}{item.half_day_session ? ` (${item.half_day_session.replace('_', ' ')})` : ''}</Text>
        {!!item.reason && <Text variant="muted" numberOfLines={2}>{item.reason}</Text>}
      </View>
      {item.status === 'pending' && (
        <Pressable hitSlop={8} disabled={cancelling} onPress={() => onCancel(item)} accessibilityLabel="Cancel request">
          <Ionicons name="close-circle-outline" size={22} color={colors.danger} />
        </Pressable>
      )}
    </View>
  )
})

/** Balances for this year, my requests, and the way to apply. */
export default function LeaveScreen() {
  const qc = useQueryClient()
  const employeeId = useEmployeeId()
  const year = new Date().getFullYear()

  const balances = useQuery({ queryKey: queryKeys.balances(employeeId ?? 0, year), queryFn: () => leave.balances(employeeId!, year), enabled: !!employeeId })
  // All my requests, a page at a time as the list scrolls.
  const mine = useInfiniteQuery({
    queryKey: queryKeys.myLeaves,
    queryFn: ({ pageParam }) => leave.mine(pageParam),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta.current_page < last.meta.last_page ? last.meta.current_page + 1 : undefined),
  })
  const requests = useMemo(() => mine.data?.pages.flatMap((p) => p.data) ?? [], [mine.data])

  const cancel = useMutation({
    mutationFn: (l: Leave) => leave.cancel(l.id),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['leaves'] }); void qc.invalidateQueries({ queryKey: ['leave-balances'] }) },
    onError: (e) => Alert.alert('Could not cancel', errorMessage(e)),
  })
  const askCancel = (l: Leave) => Alert.alert('Cancel this request?', 'Your approver will no longer see it.', [
    { text: 'Keep', style: 'cancel' }, { text: 'Cancel request', style: 'destructive', onPress: () => cancel.mutate(l) },
  ])

  const refresh = () => { void balances.refetch(); void mine.refetch() }

  const header = (
    <View style={{ gap: space.lg, marginBottom: space.md }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text variant="title">Leave</Text>
        <Button title="Apply" icon="add" size="sm" onPress={() => router.push('/leave/apply')} style={{ paddingHorizontal: 16 }} />
      </Row>
      {balances.error && <Banner text={errorMessage(balances.error)} />}
      {balances.isLoading ? <Skeleton height={112} /> : (balances.data?.length ?? 0) > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.md, paddingRight: space.lg }} style={{ marginRight: -space.lg }}>
          {balances.data!.map((b, i) => <BalanceCard key={b.id} b={b} i={i} />)}
        </ScrollView>
      )}
      <SectionHeader title="My requests" />
      {mine.error && <Banner text={errorMessage(mine.error)} />}
    </View>
  )

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.canvas }}>
      <FlatList
        data={requests}
        onEndReached={() => { if (mine.hasNextPage && !mine.isFetchingNextPage) void mine.fetchNextPage() }}
        onEndReachedThreshold={0.4}
        ListFooterComponent={mine.isFetchingNextPage ? <Loading /> : undefined}
        keyExtractor={(l) => String(l.id)}
        renderItem={({ item }) => <LeaveRow item={item} onCancel={askCancel} cancelling={cancel.isPending} />}
        ListHeaderComponent={header}
        ListEmptyComponent={mine.isLoading ? <ListSkeleton /> : (
          <Card><Empty icon="airplane-outline" title="No leave requests" text="Plan time off and track approval here."
            action={<Button title="Apply for leave" variant="secondary" size="sm" icon="add" onPress={() => router.push('/leave/apply')} style={{ marginTop: 8 }} />} /></Card>
        )}
        ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
        contentContainerStyle={{ padding: space.lg, paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={balances.isRefetching || mine.isRefetching} onRefresh={refresh} colors={[colors.brand]} />}
      />
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  balance: { width: 150, backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.md, gap: 4, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  swatch: { width: 8, height: 8, borderRadius: 4 },
  track: { height: 5, borderRadius: 3, backgroundColor: '#eef2f6', marginTop: 6, overflow: 'hidden' },
  fill: { height: 5, borderRadius: 3 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.surface, borderRadius: radius.md, padding: space.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
})
