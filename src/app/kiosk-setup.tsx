import { useState } from 'react'
import { ScrollView } from 'react-native'
import { useMutation } from '@tanstack/react-query'
import { errorMessage } from '@/api/client'
import { useKiosk } from '@/store/kiosk'
import { Banner, Button, Card, Input, Text } from '@/components/ui'
import { space } from '@/theme'

/** Pair this phone or tablet as the shop's punch device with the code from the admin. */
export default function KioskSetupScreen() {
  const pair = useKiosk((s) => s.pair)
  const [code, setCode] = useState('')
  const save = useMutation({
    mutationFn: () => pair(code),
    onError: () => {},
  })
  const ready = code.replace(/[^A-Za-z0-9]/g, '').length >= 8

  return (
    <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.lg }} keyboardShouldPersistTaps="handled">
      <Text variant="body">
        Keep this phone or tablet at the counter: staff punch in and out on it with their employee code and a PIN — they don’t need
        their own phone or a login.
      </Text>
      <Card style={{ gap: 6 }}>
        <Text variant="label">How to get a code</Text>
        <Text variant="caption">An admin opens PeopleNex on the web → Shifts & Rules → Shop Punch Devices → Add device, and reads you the 8-letter code.</Text>
      </Card>
      <Input label="Pairing code" value={code} onChangeText={(v) => setCode(v.toUpperCase())} autoCapitalize="characters" autoCorrect={false}
        maxLength={12} placeholder="e.g. K7M2QX9P" style={{ letterSpacing: 4, fontSize: 20, fontWeight: '700' }} autoFocus
        returnKeyType="go" onSubmitEditing={() => ready && save.mutate()} />
      {save.error && <Banner text={errorMessage(save.error, 'That code didn’t work.')} />}
      <Button title="Use as shop punch device" icon="tablet-portrait-outline" size="lg" loading={save.isPending} disabled={!ready} onPress={() => save.mutate()} />
      <Text variant="muted" style={{ textAlign: 'center' }}>To use the app for yourself again later, stop the punch device mode from its screen.</Text>
    </ScrollView>
  )
}
