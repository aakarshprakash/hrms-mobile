import { useEffect, useRef, useState, type ComponentRef } from 'react'
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View, type TextInput } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useMutation, useQuery } from '@tanstack/react-query'
import { auth, mobile } from '@/api/endpoints'
import { APP_VERSION, errorCode, errorMessage } from '@/api/client'
import { useAuth } from '@/store/auth'
import { Banner, Button, Input, Text } from '@/components/ui'
import { colors, font, space } from '@/theme'

const isNewer = (a: string, b: string) => {
  const pa = a.split('.').map(Number)
  const pb = b.split('.').map(Number)
  for (let i = 0; i < 3; i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) > (pb[i] ?? 0)
  return false
}

export default function LoginScreen() {
  const signIn = useAuth((s) => s.signIn)
  const notice = useAuth((s) => s.notice)
  const clearNotice = useAuth((s) => s.clearNotice)
  const setBlocked = useAuth((s) => s.setBlocked)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mode, setMode] = useState<'login' | 'forgot'>('login')
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null)

  // The platform can close the app or require an update before anyone signs in.
  const { data: config } = useQuery({ queryKey: ['mobile-config'], queryFn: mobile.config, staleTime: 5 * 60_000 })
  useEffect(() => {
    if (!config) return
    if (!config.enabled) setBlocked({ code: 'MOBILE_DISABLED', message: config.message ?? 'The mobile app is not available right now. Please use the web app.' })
    else if (config.min_version && isNewer(config.min_version, APP_VERSION)) {
      setBlocked({ code: 'APP_UPDATE_REQUIRED', message: 'A newer version of the app is required. Please update to continue.' })
    }
  }, [config, setBlocked])

  const login = useMutation({
    mutationFn: () => signIn(email, password),
    onMutate: clearNotice,
  })
  const forgot = useMutation({ mutationFn: () => auth.forgotPassword(email.trim().toLowerCase()) })

  const blockingCode = errorCode(login.error)
  const canSubmit = email.includes('@') && (mode === 'forgot' || password.length > 0)

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.brand}>
            <Image source={require('../../assets/logo.png')} style={styles.logo} resizeMode="contain" accessibilityLabel="PeopleNex" />
          </View>

          <View style={{ gap: 6 }}>
            <Text variant="title">{mode === 'login' ? 'Welcome back' : 'Reset password'}</Text>
            <Text variant="caption" style={{ fontSize: font.base }}>
              {mode === 'login' ? 'Sign in with your work email to punch, apply for leave and see your payslips.'
                : 'We’ll email you a link to set a new password.'}
            </Text>
          </View>

          <View style={{ gap: space.lg }}>
            {!!notice && <Banner tone="warning" text={notice} />}
            {login.error && !blockingCode && <Banner text={errorMessage(login.error)} />}
            {forgot.isSuccess && <Banner tone="success" text={forgot.data.message} />}
            {forgot.error && <Banner text={errorMessage(forgot.error)} />}

            <Input label="Work email" value={email} onChangeText={setEmail} placeholder="you@company.com"
              keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="emailAddress"
              returnKeyType={mode === 'login' ? 'next' : 'send'} submitBehavior="submit"
              onSubmitEditing={() => (mode === 'login' ? passwordRef.current?.focus() : canSubmit && forgot.mutate())} />
            {mode === 'login' && (
              <Input inputRef={passwordRef} label="Password" value={password} onChangeText={setPassword} secure placeholder="Your password"
                autoComplete="password" textContentType="password" returnKeyType="go" onSubmitEditing={() => canSubmit && login.mutate()} />
            )}

            {mode === 'login' ? (
              <>
                <Button title="Sign in" size="lg" loading={login.isPending} disabled={!canSubmit} onPress={() => login.mutate()} />
                <Pressable onPress={() => { setMode('forgot'); login.reset() }} hitSlop={8} style={{ alignSelf: 'center' }}>
                  <Text style={styles.link}>Forgot password?</Text>
                </Pressable>
              </>
            ) : (
              <>
                <Button title="Send reset link" size="lg" loading={forgot.isPending} disabled={!canSubmit} onPress={() => forgot.mutate()} />
                <Pressable onPress={() => { setMode('login'); forgot.reset() }} hitSlop={8} style={{ alignSelf: 'center' }}>
                  <Text style={styles.link}>Back to sign in</Text>
                </Pressable>
              </>
            )}
          </View>

          <View style={{ flex: 1 }} />
          <Pressable onPress={() => router.push('/kiosk-setup')} hitSlop={8} style={styles.kiosk} accessibilityRole="button">
            <Ionicons name="tablet-portrait-outline" size={16} color={colors.textSecondary} />
            <Text variant="caption" style={{ fontWeight: '600' }}>Use as shop punch device</Text>
          </Pressable>
          <Text variant="muted" style={{ textAlign: 'center', fontSize: font.xs }}>
            PeopleNex HRMS · by Sysnac · v{APP_VERSION}
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, padding: space.xl, paddingTop: 48, gap: space.xxl },
  brand: { alignItems: 'flex-start' },
  logo: { width: 210, height: 64 },
  link: { color: colors.brand, fontWeight: '600', fontSize: font.sm },
  kiosk: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, alignSelf: 'center', paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: colors.border },
})
