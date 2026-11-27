import { useMemo, useState } from 'react'
import { Alert, FlatList, RefreshControl, StyleSheet, View } from 'react-native'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { approvals, queryKeys } from '@/api/endpoints'
import { errorMessage } from '@/api/client'
import type { Approval } from '@/api/types'
import { Avatar, Badge, Banner, Button, Card, Empty, Row, Segmented, Text, ListSkeleton } from '@/components/ui'
import { colors, radius, space } from '@/theme'
import { days, formatDay, formatMinutes, relative, titleCase } from '@/lib/format'

type Tab = 'leave' | 'regularization' | 'overtime'

function summary(item: Approval) {
  if (item.module === 'leave') {
    const range = item.start_date === item.end_date ? formatDay(item.start_date!) : `${formatDay(item.start_date!, { day: 'numeric', month: 'short' })} – ${formatDay(item.end_date!)}`
    return `${item.leave_type?.name ?? 'Leave'} · ${range} · ${days(item.days ?? 0)}`
  }
  if (item.module === 'regularization') {
    const times = [item.requested_check_in && `in ${item.requested_check_in.slice(-8, -3) || item.requested_check_in}`, item.requested_check_out && `out ${item.requested_check_out.slice(-8, -3) || item.requested_check_out}`].filter(Boolean).join(', ')
    return `Correction for ${item.date ? formatDay(item.date) : 'a day'}${times ? ` · ${times}` : ''}`
  }
  return `Overtime ${item.date ? `on ${formatDay(item.date)}` : ''} · ${formatMinutes(item.requested_minutes ?? item.minutes ?? 0)}`
}

function ApprovalCard({ item, onDecide, busy }: { item: Approval; onDecide: (i: Approval, d: 'approve' | 'reject') => void; busy: boolean }) {
  return (
    <Card style={{ gap: space.md }}>
      <Row gap={space.md}>
        <Avatar name={item.employee?.name} size={40} />
        <View style={{ flex: 1 }}>
          <Text variant="body" style={{ fontWeight: '700' }} numberOfLines={1}>{titleCase(item.employee?.name) || 'Employee'}</Text>
          <Text variant="caption" numberOfLines={1}>{[item.employee?.designation, item.employee?.department].filter(Boolean).join(' · ') || item.employee?.employee_code}</Text>
        </View>
        <Text variant="muted">{relative(item.created_at)}</Text>
      </Row>
      <Text variant="body">{summary(item)}</Text>
      {!!item.reason && <Text variant="caption" style={styles.reason}>“{item.reason}”</Text>}
      {item.step && item.step.of > 1 && <Badge label={`Step ${item.step.number} of ${item.step.of}`} tone="brand" />}
      {item.designated ? (
        <Row gap={space.md}>
          <Button title="Reject" variant="secondary" icon="close" style={{ flex: 1 }} disabled={busy} onPress={() => onDecide(item, 'reject')} />
          <Button title="Approve" variant="success" icon="checkmark" style={{ flex: 1 }} disabled={busy} onPress={() => onDecide(item, 'approve')} />
        </Row>
      ) : <Text variant="muted">Waiting for {item.step?.waiting_for ?? 'another approver'}</Text>}
    </Card>
  )
}

/** Requests waiting for me: leave, attendance corrections and overtime. */
export default function ApprovalsScreen() {
  const qc = useQueryClient()
  const [tab, setTab] = useState<Tab>('leave')
  const { data, isLoading, error, refetch, isRefetching } = useQuery({ queryKey: queryKeys.approvals, queryFn: approvals.list })

  const decide = useMutation({
    mutationFn: ({ item, decision }: { item: Approval; decision: 'approve' | 'reject' }) => approvals.decide(item, decision),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['approvals'] }) },
    onError: (e) => Alert.alert('Could not save', errorMessage(e)),
  })

  const ask = (item: Approval, decision: 'approve' | 'reject') => Alert.alert(
    decision === 'approve' ? 'Approve this request?' : 'Reject this request?',
    `${titleCase(item.employee?.name) || 'The employee'} will be notified.`,
    [{ text: 'Cancel', style: 'cancel' }, { text: decision === 'approve' ? 'Approve' : 'Reject', style: decision === 'reject' ? 'destructive' : 'default', onPress: () => decide.mutate({ item, decision }) }],
  )

  const counts = useMemo(() => ({ leave: data?.leave.length ?? 0, regularization: data?.regularization.length ?? 0, overtime: data?.overtime.length ?? 0 }), [data])
  const rows = data?.[tab] ?? []

  return (
    <FlatList
      style={{ backgroundColor: colors.canvas }}
      data={rows}
      keyExtractor={(r) => `${r.module}-${r.id}`}
      renderItem={({ item }) => <ApprovalCard item={item} onDecide={ask} busy={decide.isPending} />}
      ListHeaderComponent={
        <View style={{ gap: space.md, marginBottom: space.md }}>
          <Segmented<Tab> value={tab} onChange={setTab} options={[
            { key: 'leave', label: `Leave${counts.leave ? ` (${counts.leave})` : ''}` },
            { key: 'regularization', label: `Corrections${counts.regularization ? ` (${counts.regularization})` : ''}` },
            { key: 'overtime', label: `Overtime${counts.overtime ? ` (${counts.overtime})` : ''}` },
          ]} />
          {error && <Banner text={errorMessage(error)} />}
        </View>
      }
      ListEmptyComponent={isLoading ? <ListSkeleton /> : <Card><Empty icon="checkmark-done-circle-outline" title="You’re all caught up" text="New requests from your team appear here." /></Card>}
      ItemSeparatorComponent={() => <View style={{ height: space.md }} />}
      contentContainerStyle={{ padding: space.lg, paddingBottom: 32 }}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} colors={[colors.brand]} />}
    />
  )
}

const styles = StyleSheet.create({
  reason: { backgroundColor: '#f8fafc', borderRadius: radius.sm, padding: space.sm, fontStyle: 'italic' },
})
