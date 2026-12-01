import { useMemo, useState } from 'react'
import { Alert, ScrollView, View } from 'react-native'
import { router } from 'expo-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { leave, queryKeys } from '@/api/endpoints'
import { errorMessage } from '@/api/client'
import { useAuth } from '@/store/auth'
import { Banner, Button, Card, Chip, Input, Loading, Row, Segmented, Text } from '@/components/ui'
import { DateField } from '@/components/DateField'
import { colors, font, space } from '@/theme'
import { days, isoDate, parseDay } from '@/lib/format'

type Session = 'full' | 'first_half' | 'second_half'

/** Apply for leave: pick a type and dates; the server's quote shows the days counted and what's left before submitting. */
export default function ApplyLeaveScreen() {
  const qc = useQueryClient()
  const branchId = useAuth((s) => s.session?.user.employee?.branch_id ?? s.session?.user.branch_id)
  const today = isoDate()
  const [picked, setTypeId] = useState<number | null>(null)
  const [start, setStartDate] = useState(today)
  const [end, setEnd] = useState(today)
  const [session, setSession] = useState<Session>('full')
  const [reason, setReason] = useState('')

  const types = useQuery({ queryKey: queryKeys.leaveTypes, queryFn: leave.types, staleTime: 10 * 60_000 })
  const available = useMemo(() => (types.data ?? []).filter((t) => t.is_active && (!branchId || t.branch_id === branchId)), [types.data, branchId])
  // The first type is preselected until the person picks one.
  const type = available.find((t) => t.id === picked) ?? available[0]
  const typeId = type?.id ?? null

  // Moving the start past the end drags the end along.
  const setStart = (v: string) => {
    setStartDate(v)
    if (parseDay(end) < parseDay(v)) setEnd(v)
  }

  const singleDay = start === end
  // Only a type that allows half days sends a session (a half day picked on another type doesn't carry over).
  const halfDay = singleDay && type?.allow_half_day && session !== 'full' ? session : null

  const quote = useQuery({
    queryKey: ['leave-quote', typeId, start, end, halfDay],
    queryFn: () => leave.quote({ leave_type_id: typeId!, start_date: start, end_date: end, half_day_session: halfDay }),
    enabled: !!typeId,
    staleTime: 0,
  })

  const apply = useMutation({
    mutationFn: () => leave.apply({ leave_type_id: typeId!, start_date: start, end_date: end, half_day_session: halfDay, reason: reason.trim() || undefined }),
    onSuccess: (r) => {
      void qc.invalidateQueries({ queryKey: ['leaves'] })
      void qc.invalidateQueries({ queryKey: ['leave-balances'] })
      Alert.alert('Request sent', r.message || 'Your approver will review it.')
      router.back()
    },
  })

  const q = quote.data
  const blocking = q?.errors?.length ? q.errors : null

  return (
    <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <View style={{ gap: 8 }}>
        <Text variant="label">Leave type</Text>
        {types.isLoading ? <Loading /> : (
          <Row style={{ flexWrap: 'wrap' }}>
            {available.map((t) => <Chip key={t.id} label={t.name} active={t.id === typeId} onPress={() => setTypeId(t.id)} />)}
          </Row>
        )}
        {types.error && <Banner text={errorMessage(types.error)} />}
      </View>

      <Row gap={space.md}>
        <DateField label="From" value={start} onChange={setStart} />
        <DateField label="To" value={end} onChange={setEnd} minimumDate={parseDay(start)} />
      </Row>

      {singleDay && type?.allow_half_day && (
        <View style={{ gap: 8 }}>
          <Text variant="label">Duration</Text>
          <Segmented<Session> value={session} onChange={setSession}
            options={[{ key: 'full', label: 'Full day' }, { key: 'first_half', label: 'First half' }, { key: 'second_half', label: 'Second half' }]} />
        </View>
      )}

      <Input label="Reason" value={reason} onChangeText={setReason} placeholder="Optional — helps your approver"
        multiline numberOfLines={3} style={{ minHeight: 70, textAlignVertical: 'top', paddingTop: 12 }} maxLength={1000} />

      <Card style={{ gap: 8 }}>
        {quote.isFetching && !q ? <Loading /> : q ? (
          <>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text variant="caption">Days counted</Text>
              <Text style={{ fontSize: font.lg, fontWeight: '800' }}>{days(q.days)}</Text>
            </Row>
            {!q.unlimited && q.balance !== null && (
              <>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Text variant="caption">Available now</Text>
                  <Text style={{ fontWeight: '700' }}>{days(q.balance.available)}</Text>
                </Row>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Text variant="caption">Balance after this</Text>
                  <Text style={{ fontWeight: '700', color: q.balance.after < 0 ? colors.danger : colors.success }}>{days(q.balance.after)}</Text>
                </Row>
              </>
            )}
            {!q.paid && <Text variant="caption" style={{ color: colors.warning }}>Unpaid leave — salary is deducted for these days.</Text>}
            {(q.warnings ?? []).map((w) => <Banner key={w} tone="warning" text={w} />)}
            {(blocking ?? []).map((w) => <Banner key={w} text={w} />)}
          </>
        ) : quote.error ? <Banner text={errorMessage(quote.error)} /> : <Text variant="muted">Pick a leave type and dates.</Text>}
      </Card>

      {apply.error && <Banner text={errorMessage(apply.error)} />}
      <Button title="Submit request" size="lg" icon="paper-plane-outline" loading={apply.isPending}
        disabled={!typeId || !!blocking || quote.isFetching} onPress={() => apply.mutate()} />
    </ScrollView>
  )
}
