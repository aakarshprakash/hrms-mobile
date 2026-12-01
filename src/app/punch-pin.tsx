import { useState } from 'react'
import { Alert, ScrollView } from 'react-native'
import { router } from 'expo-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { punchPin, queryKeys } from '@/api/endpoints'
import { errorMessage } from '@/api/client'
import { Banner, Button, Card, Input, Text } from '@/components/ui'
import { colors, space } from '@/theme'

const digits = (v: string) => v.replace(/\D/g, '').slice(0, 6)

/** My PIN for the shop punch device (with my employee code). */
export default function PunchPinScreen() {
  const qc = useQueryClient()
  const { data } = useQuery({ queryKey: queryKeys.punchPin, queryFn: punchPin.get })
  const [pin, setPin] = useState('')
  const [again, setAgain] = useState('')
  const save = useMutation({
    mutationFn: () => punchPin.set(pin),
    onSuccess: (r) => { void qc.invalidateQueries({ queryKey: queryKeys.punchPin }); Alert.alert('PIN saved', r.message); router.back() },
  })
  const mismatch = again.length > 0 && again !== pin

  return (
    <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.lg }} keyboardShouldPersistTaps="handled">
      <Text variant="body">
        At the shop punch device, type your employee code and this PIN to punch in or out — handy when your phone isn’t with you.
      </Text>
      {data && (
        <Card style={{ gap: 4 }}>
          <Text variant="caption">Your employee code</Text>
          <Text style={{ fontSize: 24, fontWeight: '800', color: colors.text, letterSpacing: 1 }}>{data.employee_code}</Text>
          <Text variant="caption">{data.set ? 'A PIN is set. Enter a new one below to change it.' : 'You have no PIN yet.'}</Text>
        </Card>
      )}
      <Input label="New PIN (4–6 digits)" value={pin} onChangeText={(v) => setPin(digits(v))} keyboardType="number-pad" secure maxLength={6} autoFocus />
      <Input label="Repeat PIN" value={again} onChangeText={(v) => setAgain(digits(v))} keyboardType="number-pad" secure maxLength={6}
        error={mismatch ? 'The PINs don’t match.' : undefined} />
      {save.error && <Banner text={errorMessage(save.error)} />}
      <Button title="Save PIN" size="lg" icon="keypad-outline" loading={save.isPending} disabled={pin.length < 4 || pin !== again} onPress={() => save.mutate()} />
      <Text variant="muted" style={{ textAlign: 'center' }}>Don’t use your birth year or 1234. Never tell anyone your PIN.</Text>
    </ScrollView>
  )
}
