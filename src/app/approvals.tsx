import { memo, useMemo, useState } from 'react'
import { Alert, FlatList, RefreshControl, StyleSheet, View } from 'react-native'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { advances, approvals, coverage, queryKeys } from '@/api/endpoints'
import { errorMessage } from '@/api/client'
import type { AdvanceRequest, Approval } from '@/api/types'
import { useAuth, useFeature } from '@/store/auth'
import { Avatar, Badge, Banner, Button, Card, Empty, Input, Row, Segmented, Text, ListSkeleton } from '@/components/ui'
import { colors, radius, space } from '@/theme'
import { days, formatDay, formatMinutes, formatTime, money, relative, titleCase } from '@/lib/format'

type Tab = 'leave' | 'regularization' | 'overtime'
type Decision = 'approve' | 'reject'

function summary(item: Approval) {
  if (item.module === 'leave') {
    const range = item.start_date === item.end_date ? formatDay(item.start_date!) : `${formatDay(item.start_date!, { day: 'numeric', month: 'short' })} – ${formatDay(item.end_date!)}`
    return `${item.leave_type?.name ?? 'Leave'} · ${range} · ${days(item.days ?? 0)}`
  }
  if (item.module === 'regularization') {
    // The requested times are full instants (UTC); show them in the phone's time like every other time.
    const times = [item.requested_check_in && `in ${formatTime(item.requested_check_in)}`, item.requested_check_out && `out ${formatTime(item.requested_check_out)}`].filter(Boolean).join(', ')
    return `Correction for ${item.date ? formatDay(item.date) : 'a day'}${times ? ` · ${times}` : ''}`
  }
  return `Overtime ${item.date ? `on ${formatDay(item.date)}` : ''} · ${formatMinutes(item.requested_minutes ?? item.minutes ?? 0)}`
}

/** Days on which approving this leave takes a team below its minimum staffing (nothing shown when it doesn't). */
function StaffingImpact({ leaveId }: { leaveId: number }) {
  const { data } = useQuery({ queryKey: queryKeys.leaveImpact(leaveId), queryFn: () => coverage.leaveImpact(leaveId), staleTime: 60_000 })
  if (!data?.length) return null
  const shown = data.slice(0, 3).map((d) => `${d.rule} at ${d.expected} of ${d.required} on ${formatDay(d.date, { day: 'numeric', month: 'short' })}`)
  return (
    <Banner tone="danger" icon="people-outline"
      text={`Approving leaves ${shown.join('; ')}${data.length > 3 ? ` (+${data.length - 3} more days)` : ''}.`} />
  )
}

const ApprovalCard = memo(function ApprovalCard({ item, onDecide, busy }: { item: Approval; onDecide: (i: Approval, d: Decision, note?: string) => void; busy: boolean }) {
  const [rejecting, setRejecting] = useState(false)
  const [note, setNote] = useState('')
  const balance = item.module === 'leave' && item.balance !== null && item.balance !== undefined ? Number(item.balance) : null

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
      {balance !== null && (
        <Text variant="caption" style={{ color: balance - Number(item.days ?? 0) < 0 ? colors.danger : colors.textSecondary }}>
          Balance {days(balance)} · after this {days(balance - Number(item.days ?? 0))}
        </Text>
      )}
      {!!item.reason && <Text variant="caption" style={styles.reason}>“{item.reason}”</Text>}
      {item.module === 'leave' && <StaffingImpact leaveId={item.id} />}
      {item.step && item.step.of > 1 && <Badge label={`Step ${item.step.number} of ${item.step.of}`} tone="brand" />}
      {/* The server lists only requests I may decide; when the step is someone else's (an admin or HR
          covering for a manager), say so, but still allow the decision, as the web app does. */}
      {!item.designated && (
        <Text variant="muted">Waiting for {(item.step?.waiting_for ?? 'another approver').toLowerCase()} · you’d be stepping in</Text>
      )}
      {rejecting ? (
        <View style={{ gap: space.sm }}>
          <Input value={note} onChangeText={setNote} placeholder="Reason for rejecting (optional, shared with the employee)" multiline maxLength={1000}
            style={{ minHeight: 56, textAlignVertical: 'top', paddingTop: 10 }} autoFocus />
          <Row gap={space.md}>
            <Button title="Back" variant="secondary" style={{ flex: 1 }} disabled={busy} onPress={() => { setRejecting(false); setNote('') }} />
            <Button title="Reject" variant="danger" icon="close" style={{ flex: 1 }} loading={busy} onPress={() => onDecide(item, 'reject', note.trim() || undefined)} />
          </Row>
        </View>
      ) : (
        <Row gap={space.md}>
          <Button title="Reject" variant="secondary" icon="close" style={{ flex: 1 }} disabled={busy} onPress={() => setRejecting(true)} />
          <Button title="Approve" variant="success" icon="checkmark" style={{ flex: 1 }} disabled={busy} onPress={() => onDecide(item, 'approve')} />
        </Row>
      )}
    </Card>
  )
})

/** Requests waiting for me: leave, attendance corrections and overtime. */
export default function ApprovalsScreen() {
  const qc = useQueryClient()
  const [tab, setTab] = useState<Tab | 'advance'>('leave')
  const payrollManager = useAuth((s) => !!s.session?.user.is_tenant_admin || !!s.session?.user.permissions.includes('payroll.manage'))
  const payroll = useFeature('payroll')
  const { data, isLoading, error, refetch, isRefetching } = useQuery({ queryKey: queryKeys.approvals, queryFn: approvals.list })
  const advanceQuery = useQuery({ queryKey: queryKeys.pendingAdvances, queryFn: () => advances.list({ status: 'pending' }), enabled: payrollManager && payroll })

  const decide = useMutation({
    mutationFn: ({ item, decision, note }: { item: Approval; decision: Decision; note?: string }) => approvals.decide(item, decision, note),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['approvals'] })
      void qc.invalidateQueries({ queryKey: ['team'] })
    },
    onError: (e) => Alert.alert('Could not save', errorMessage(e)),
  })

  const ask = (item: Approval, decision: Decision, note?: string) => {
    if (decision === 'reject') return decide.mutate({ item, decision, note }) // the inline note step is the confirmation
    Alert.alert('Approve this request?', `${titleCase(item.employee?.name) || 'The employee'} will be notified.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Approve', onPress: () => decide.mutate({ item, decision }) },
    ])
  }

  const counts = useMemo(() => ({ leave: data?.leave.length ?? 0, regularization: data?.regularization.length ?? 0, overtime: data?.overtime.length ?? 0 }), [data])
  const advanceRows = advanceQuery.data?.data ?? []
  const rows: (Approval | AdvanceRequest)[] = tab === 'advance' ? advanceRows : data?.[tab] ?? []
  const busyId = decide.isPending ? decide.variables?.item.id : null
  const showAdvances = payrollManager && payroll
  const four = showAdvances

  return (
    <FlatList<Approval | AdvanceRequest>
      style={{ backgroundColor: colors.canvas }}
      data={rows}
      keyExtractor={(r) => ('module' in r ? `${r.module}-${r.id}` : `advance-${r.id}`)}
      renderItem={({ item }) => ('module' in item
        ? <ApprovalCard item={item} onDecide={ask} busy={busyId === item.id} />
        : <AdvanceCard item={item} />)}
      ListHeaderComponent={
        <View style={{ gap: space.md, marginBottom: space.md }}>
          <Segmented<Tab | 'advance'> value={tab} onChange={setTab} options={[
            { key: 'leave', label: `Leave${counts.leave ? ` (${counts.leave})` : ''}` },
            { key: 'regularization', label: `${four ? 'Fixes' : 'Corrections'}${counts.regularization ? ` (${counts.regularization})` : ''}` },
            { key: 'overtime', label: `${four ? 'OT' : 'Overtime'}${counts.overtime ? ` (${counts.overtime})` : ''}` },
            ...(showAdvances ? [{ key: 'advance' as const, label: `Advance${advanceRows.length ? ` (${advanceRows.length})` : ''}` }] : []),
          ]} />
          {(tab === 'advance' ? advanceQuery.error : error) && <Banner text={errorMessage(tab === 'advance' ? advanceQuery.error : error)} />}
        </View>
      }
      ListEmptyComponent={(tab === 'advance' ? advanceQuery.isLoading : isLoading) ? <ListSkeleton />
        : <Card><Empty icon="checkmark-done-circle-outline" title="You’re all caught up" text={tab === 'advance' ? 'Salary advance requests appear here.' : 'New requests from your team appear here.'} /></Card>}
      ItemSeparatorComponent={() => <View style={{ height: space.md }} />}
      contentContainerStyle={{ padding: space.lg, paddingBottom: 32 }}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={isRefetching || advanceQuery.isRefetching} onRefresh={() => { void refetch(); void advanceQuery.refetch() }} colors={[colors.brand]} />}
    />
  )
}

/** A salary advance request: approve (recovered from salary over the months asked) or reject with a note. */
function AdvanceCard({ item }: { item: AdvanceRequest }) {
  const qc = useQueryClient()
  const [rejecting, setRejecting] = useState(false)
  const [note, setNote] = useState('')
  const done = (message: string) => { void qc.invalidateQueries({ queryKey: ['advances'] }); Alert.alert('Saved', message) }
  const approve = useMutation({ mutationFn: () => advances.approve(item.id, {}), onSuccess: (r) => done(r.message), onError: (e) => Alert.alert('Could not save', errorMessage(e)) })
  const reject = useMutation({ mutationFn: () => advances.reject(item.id, note.trim() || undefined), onSuccess: (r) => done(r.message), onError: (e) => Alert.alert('Could not save', errorMessage(e)) })
  const busy = approve.isPending || reject.isPending
  const name = titleCase(item.employee?.name) || 'Employee'

  return (
    <Card style={{ gap: space.md }}>
      <Row gap={space.md}>
        <Avatar name={item.employee?.name} size={40} />
        <View style={{ flex: 1 }}>
          <Text variant="body" style={{ fontWeight: '700' }} numberOfLines={1}>{name}</Text>
          <Text variant="caption" numberOfLines={1}>{item.employee?.designation ?? item.employee?.employee_code}</Text>
        </View>
        <Text variant="muted">{relative(item.created_at)}</Text>
      </Row>
      <Text variant="body">Salary advance · <Text variant="body" style={{ fontWeight: '800' }}>{money(item.amount)}</Text></Text>
      <Text variant="caption">Repay over {item.recover_months} month{item.recover_months === 1 ? '' : 's'} · {money(item.emi)} a month from salary</Text>
      {!!item.reason && <Text variant="caption" style={styles.reason}>“{item.reason}”</Text>}
      {rejecting ? (
        <View style={{ gap: space.sm }}>
          <Input value={note} onChangeText={setNote} placeholder="Reason (optional, shared with the employee)" multiline maxLength={500}
            style={{ minHeight: 56, textAlignVertical: 'top', paddingTop: 10 }} autoFocus />
          <Row gap={space.md}>
            <Button title="Back" variant="secondary" style={{ flex: 1 }} disabled={busy} onPress={() => { setRejecting(false); setNote('') }} />
            <Button title="Reject" variant="danger" icon="close" style={{ flex: 1 }} loading={reject.isPending} onPress={() => reject.mutate()} />
          </Row>
        </View>
      ) : (
        <Row gap={space.md}>
          <Button title="Reject" variant="secondary" icon="close" style={{ flex: 1 }} disabled={busy} onPress={() => setRejecting(true)} />
          <Button title="Approve" variant="success" icon="checkmark" style={{ flex: 1 }} loading={approve.isPending} disabled={busy}
            onPress={() => Alert.alert('Approve this advance?', `${money(item.amount)} to ${name}, recovered over ${item.recover_months} month(s) from salary.`, [
              { text: 'Cancel', style: 'cancel' }, { text: 'Approve', onPress: () => approve.mutate() },
            ])} />
        </Row>
      )}
    </Card>
  )
}

const styles = StyleSheet.create({
  reason: { backgroundColor: '#f8fafc', borderRadius: radius.sm, padding: space.sm, fontStyle: 'italic' },
})
