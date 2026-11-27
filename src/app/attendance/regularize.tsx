import { useState } from 'react'
import { Alert, ScrollView } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { attendance } from '@/api/endpoints'
import { errorMessage } from '@/api/client'
import { Banner, Button, Input, Row, Text } from '@/components/ui'
import { DateField, TimeField } from '@/components/DateField'
import { space } from '@/theme'
import { isoDate } from '@/lib/format'

/** Ask for a missed or wrong punch to be corrected; it goes to the approver like a leave request. */
export default function RegularizeScreen() {
  const qc = useQueryClient()
  const params = useLocalSearchParams<{ date?: string }>()
  const [date, setDate] = useState(params.date ?? isoDate())
  const [checkIn, setCheckIn] = useState<string | null>(null)
  const [checkOut, setCheckOut] = useState<string | null>(null)
  const [reason, setReason] = useState('')

  const submit = useMutation({
    mutationFn: () => attendance.regularize({
      date, reason: reason.trim(),
      requested_check_in: checkIn ?? undefined,
      requested_check_out: checkOut ?? undefined,
    }),
    onSuccess: (r) => {
      void qc.invalidateQueries({ queryKey: ['attendance'] })
      Alert.alert('Request sent', r.message ?? 'Your approver will review it.')
      router.back()
    },
  })

  return (
    <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <Text variant="caption">Forgot to punch, or the time is wrong? Tell your approver what the correct times were.</Text>
      <DateField label="Day" value={date} onChange={setDate} maximumDate={new Date()} />
      <Row gap={space.md}>
        <TimeField label="Correct punch in" value={checkIn} onChange={setCheckIn} />
        <TimeField label="Correct punch out" value={checkOut} onChange={setCheckOut} />
      </Row>
      <Input label="Reason" value={reason} onChangeText={setReason} placeholder="e.g. Client visit — punched from the site late"
        multiline numberOfLines={3} style={{ minHeight: 70, textAlignVertical: 'top', paddingTop: 12 }} maxLength={1000} />
      {submit.error && <Banner text={errorMessage(submit.error)} />}
      <Button title="Send request" size="lg" icon="paper-plane-outline" loading={submit.isPending}
        disabled={!reason.trim() || (!checkIn && !checkOut)} onPress={() => submit.mutate()} />
    </ScrollView>
  )
}
