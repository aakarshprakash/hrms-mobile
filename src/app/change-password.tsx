import { useState } from 'react'
import { Alert, ScrollView } from 'react-native'
import { router } from 'expo-router'
import { useMutation } from '@tanstack/react-query'
import { auth } from '@/api/endpoints'
import { errorMessage } from '@/api/client'
import { Banner, Button, Input, Text } from '@/components/ui'
import { space } from '@/theme'

export default function ChangePasswordScreen() {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')

  const save = useMutation({
    mutationFn: () => auth.changePassword({ current_password: current, password: next, password_confirmation: confirm }),
    onSuccess: (r) => { Alert.alert('Password changed', r.message); router.back() },
  })
  const mismatch = confirm.length > 0 && next !== confirm

  return (
    <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.lg }} keyboardShouldPersistTaps="handled">
      <Text variant="caption">Use at least 8 characters with letters and numbers. Other devices stay signed in.</Text>
      {save.error && <Banner text={errorMessage(save.error)} />}
      <Input label="Current password" value={current} onChangeText={setCurrent} secure autoComplete="current-password" />
      <Input label="New password" value={next} onChangeText={setNext} secure autoComplete="new-password"
        error={next.length > 0 && next.length < 8 ? 'Use at least 8 characters.' : undefined} />
      <Input label="Confirm new password" value={confirm} onChangeText={setConfirm} secure autoComplete="new-password" error={mismatch ? 'The passwords don’t match.' : undefined} />
      <Button title="Change password" size="lg" loading={save.isPending} disabled={!current || next.length < 8 || mismatch} onPress={() => save.mutate()} />
    </ScrollView>
  )
}
