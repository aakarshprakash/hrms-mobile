import { useState } from 'react'
import { Alert, Pressable, View } from 'react-native'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { advances, queryKeys } from '@/api/endpoints'
import { errorMessage } from '@/api/client'
import type { AdvanceRequest } from '@/api/types'
import { Badge, Banner, Button, Card, Chip, Empty, Input, ListSkeleton, Row, Screen, Text } from '@/components/ui'
import { colors, font, space, type Tone } from '@/theme'
import { money, relative } from '@/lib/format'

const STATUS: Record<AdvanceRequest['status'], [string, Tone]> = {
  pending: ['Waiting', 'warning'], approved: ['Approved', 'success'], rejected: ['Not approved', 'danger'], cancelled: ['Cancelled', 'neutral'],
}
const MONTH_CHOICES = [1, 2, 3, 6]

/** Ask for part of my salary early, see what I still owe and what comes off next month. */
export default function AdvancesScreen() {
  const qc = useQueryClient()
  const [amount, setAmount] = useState('')
  const [months, setMonths] = useState(1)
  const [reason, setReason] = useState('')
  const { data, isLoading, error, refetch, isRefetching } = useQuery({ queryKey: queryKeys.myAdvances, queryFn: () => advances.list({ mine: true }) })
  const mine = data?.mine
  const waiting = (mine?.pending ?? 0) > 0

  const done = () => { void qc.invalidateQueries({ queryKey: ['advances'] }) }
  const ask = useMutation({
    mutationFn: () => advances.request({ amount: Number(amount), recover_months: months, reason: reason.trim() || undefined }),
    onSuccess: (r) => { setAmount(''); setReason(''); setMonths(1); done(); Alert.alert('Request sent', r.message) },
  })
  const cancel = useMutation({ mutationFn: (id: number) => advances.cancel(id), onSuccess: done, onError: (e) => Alert.alert('Could not cancel', errorMessage(e)) })

  const value = Number(amount)
  const emi = value > 0 ? Math.round(value / months) : 0

  return (
    <Screen edges={[]} refreshing={isRefetching} onRefresh={() => void refetch()}>
      {error && <Banner text={errorMessage(error)} />}

      {mine && mine.outstanding > 0 && (
        <Row gap={space.md}>
          <Card style={{ flex: 1 }}>
            <Text variant="caption">Still to repay</Text>
            <Text style={{ fontSize: font.xl, fontWeight: '800', marginTop: 4 }}>{money(mine.outstanding)}</Text>
          </Card>
          <Card style={{ flex: 1 }}>
            <Text variant="caption">Next deduction{mine.next_month ? ` · ${mine.next_month}` : ''}</Text>
            <Text style={{ fontSize: font.xl, fontWeight: '800', marginTop: 4, color: colors.warning }}>{money(mine.next_deduction)}</Text>
          </Card>
        </Row>
      )}

      <Card style={{ gap: space.md }}>
        <Text variant="subheading">Request an advance</Text>
        {waiting ? (
          <Banner tone="brand" text="You have a request waiting for a decision. You’ll be notified as soon as it’s decided." />
        ) : (
          <>
            <Input label="Amount (₹)" value={amount} onChangeText={(v) => setAmount(v.replace(/[^\d]/g, ''))} keyboardType="number-pad" placeholder="e.g. 5000" maxLength={8} />
            <View style={{ gap: 8 }}>
              <Text variant="label">Repay over</Text>
              <Row style={{ flexWrap: 'wrap' }}>
                {MONTH_CHOICES.map((m) => <Chip key={m} label={`${m} month${m === 1 ? '' : 's'}`} active={months === m} onPress={() => setMonths(m)} />)}
              </Row>
            </View>
            <Input label="Reason" value={reason} onChangeText={setReason} placeholder="Optional — helps your manager decide" multiline maxLength={500}
              style={{ minHeight: 56, textAlignVertical: 'top', paddingTop: 10 }} />
            {emi > 0 && <Text variant="caption">About <Text variant="caption" style={{ fontWeight: '800', color: colors.text }}>{money(emi)}</Text> will come off each salary.</Text>}
            {ask.error && <Banner text={errorMessage(ask.error)} />}
            <Button title="Send request" icon="paper-plane-outline" size="lg" loading={ask.isPending} disabled={!(value >= 100)} onPress={() => ask.mutate()} />
          </>
        )}
      </Card>

      <Text variant="subheading">My requests</Text>
      {isLoading ? <ListSkeleton rows={2} /> : (data?.data.length ?? 0) === 0 ? (
        <Card><Empty icon="cash-outline" title="No requests yet" text="Advances you ask for show up here." /></Card>
      ) : data!.data.map((r) => (
        <Card key={r.id} style={{ gap: 6 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text variant="body" style={{ fontWeight: '700' }}>{money(r.amount)} <Text variant="caption">over {r.recover_months} month{r.recover_months === 1 ? '' : 's'}</Text></Text>
            <Badge label={STATUS[r.status][0]} tone={STATUS[r.status][1]} />
          </Row>
          {!!r.reason && <Text variant="caption">“{r.reason}”</Text>}
          {!!r.decision_note && <Text variant="caption" style={{ color: colors.text }}>{r.decided_by ? `${r.decided_by}: ` : ''}“{r.decision_note}”</Text>}
          <Row style={{ justifyContent: 'space-between' }}>
            <Text variant="muted" style={{ fontSize: font.xs }}>{relative(r.created_at)}</Text>
            {r.status === 'pending' && (
              <Pressable onPress={() => cancel.mutate(r.id)} disabled={cancel.isPending} hitSlop={8}>
                <Text style={{ color: colors.danger, fontWeight: '700', fontSize: font.sm }}>Cancel request</Text>
              </Pressable>
            )}
          </Row>
        </Card>
      ))}
    </Screen>
  )
}
