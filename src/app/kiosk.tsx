import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react'
import { Alert, Keyboard, Pressable, StyleSheet, TextInput, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import * as Haptics from 'expo-haptics'
import { Ionicons } from '@expo/vector-icons'
import { isAxiosError } from 'axios'
import { errorMessage } from '@/api/client'
import { useKiosk } from '@/store/kiosk'
import { Text } from '@/components/ui'
import { font, radius, space } from '@/theme'

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'] as const
const BG = '#0f172a'

function useClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t) }, [])
  return now
}

/**
 * The shop punch device: employee code + PIN, then a big green "Punched in / out" (or the
 * reason it didn't work) for a few seconds before the next person. Long-press the clock to stop
 * using this phone as the punch device.
 */
export default function KioskScreen() {
  const info = useKiosk((s) => s.info)
  const loadStatus = useKiosk((s) => s.status)
  const punch = useKiosk((s) => s.punch)
  const stop = useKiosk((s) => s.stop)
  const now = useClock()
  const [code, setCode] = useState('')
  const [pin, setPin] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ ok: boolean; title: string; text: string; direction?: 'in' | 'out' } | null>(null)
  const [statusError, setStatusError] = useState<string | null>(null)
  const codeRef = useRef<ComponentRef<typeof TextInput>>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const revoked = useCallback((e: unknown) => isAxiosError(e) && e.response?.status === 401, [])

  useEffect(() => {
    loadStatus().then(() => setStatusError(null)).catch((e) => {
      if (revoked(e)) {
        Alert.alert('Device removed', 'This phone is no longer a punch device. Ask your admin for a new code if you still need it.')
        void stop()
      } else setStatusError(errorMessage(e))
    })
  }, [loadStatus, stop, revoked])
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])

  const reset = () => { setCode(''); setPin(''); setResult(null); codeRef.current?.focus() }
  const show = (r: NonNullable<typeof result>) => {
    setResult(r)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(reset, r.ok ? 4000 : 5000)
  }

  const submit = async () => {
    if (busy || !code.trim() || pin.length < 4) return
    setBusy(true)
    try {
      const r = await punch(code, pin)
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      show({ ok: true, direction: r.data.direction, title: r.message,
        text: `${r.data.direction === 'in' ? 'In' : 'Out'} at ${new Date(r.data.at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}` })
    } catch (e) {
      if (revoked(e)) { void stop(); return }
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
      setPin('')
      show({ ok: false, title: 'Not punched', text: errorMessage(e) })
    } finally {
      setBusy(false)
    }
  }

  const press = (k: (typeof KEYS)[number]) => {
    Keyboard.dismiss() // the PIN pad is on screen; the phone keyboard would cover it
    if (k === 'del') setPin((p) => p.slice(0, -1))
    else if (k === 'ok') void submit()
    else setPin((p) => (p.length < 6 ? p + k : p))
  }

  const confirmStop = () => Alert.alert('Stop punch device mode?', 'Staff won’t be able to punch on this phone until it is paired again.', [
    { text: 'Keep', style: 'cancel' },
    { text: 'Stop', style: 'destructive', onPress: () => void stop() },
  ])

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.company} numberOfLines={1}>{info?.company.name ?? 'PeopleNex'}</Text>
          <Text style={styles.sub} numberOfLines={1}>{info ? `${info.branch.name} · ${info.device.name}` : statusError ?? 'Connecting…'}</Text>
        </View>
        <Pressable onLongPress={confirmStop} delayLongPress={1500} accessibilityLabel="Clock. Long-press to stop punch device mode">
          <Text style={styles.clock}>{now.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</Text>
          <Text style={[styles.sub, { textAlign: 'right' }]}>{now.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</Text>
        </Pressable>
      </View>

      <View style={styles.body}>
        {result ? (
          <Pressable onPress={reset} style={[styles.result, { backgroundColor: result.ok ? '#059669' : '#e11d48' }]}>
            <Ionicons name={result.ok ? (result.direction === 'out' ? 'log-out-outline' : 'log-in-outline') : 'close-circle-outline'} size={64} color="#fff" />
            <Text style={styles.resultTitle}>{result.title}</Text>
            <Text style={styles.resultText}>{result.text}</Text>
          </Pressable>
        ) : (
          <>
            <Text style={styles.label}>Employee code</Text>
            <TextInput ref={codeRef} value={code} onChangeText={(v) => setCode(v.toUpperCase())} autoFocus autoCapitalize="characters" autoCorrect={false}
              placeholder="e.g. STF026" placeholderTextColor="#475569" style={styles.code} returnKeyType="next" maxLength={50} />
            <View style={styles.dots} accessibilityLabel={`PIN, ${pin.length} digits`}>
              {Array.from({ length: Math.max(4, pin.length) }, (_, i) => <View key={i} style={[styles.dot, i < pin.length && styles.dotOn]} />)}
            </View>
            <View style={styles.pad}>
              {KEYS.map((k) => {
                const off = busy || (k === 'ok' && (pin.length < 4 || !code.trim()))
                return (
                  <Pressable key={k} onPress={() => press(k)} disabled={off}
                    style={({ pressed }) => [styles.key, k === 'ok' && styles.keyOk, off && { opacity: 0.4 }, pressed && { opacity: 0.7 }]}
                    accessibilityLabel={k === 'del' ? 'Delete' : k === 'ok' ? 'Punch' : k}>
                    {k === 'del' ? <Ionicons name="backspace-outline" size={26} color="#cbd5e1" />
                      : <Text style={[styles.keyText, k === 'ok' && { fontSize: font.lg }]}>{k === 'ok' ? (busy ? '…' : 'Punch') : k}</Text>}
                  </Pressable>
                )
              })}
            </View>
            <Text style={styles.hint}>Forgot your PIN? Set a new one in the PeopleNex app (Me → Punch PIN) or ask your manager.</Text>
          </>
        )}
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.xl, paddingVertical: space.lg },
  company: { color: '#fff', fontWeight: '700', fontSize: font.md },
  sub: { color: '#94a3b8', fontSize: font.sm },
  clock: { color: '#fff', fontWeight: '800', fontSize: 26, textAlign: 'right', fontVariant: ['tabular-nums'] },
  body: { flex: 1, justifyContent: 'center', paddingHorizontal: space.xl, gap: space.md, maxWidth: 440, width: '100%', alignSelf: 'center' },
  label: { color: '#cbd5e1', fontWeight: '600', fontSize: font.sm },
  code: { backgroundColor: '#1e293b', borderColor: '#334155', borderWidth: 1, borderRadius: radius.lg, color: '#fff', fontSize: 26, fontWeight: '700', textAlign: 'center', letterSpacing: 2, paddingVertical: 14 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 14, paddingVertical: space.sm },
  dot: { width: 16, height: 16, borderRadius: 8, backgroundColor: '#334155' },
  dotOn: { backgroundColor: '#fff' },
  pad: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  key: { width: '31%', height: 64, borderRadius: radius.lg, backgroundColor: '#1e293b', alignItems: 'center', justifyContent: 'center' },
  keyOk: { backgroundColor: '#2563eb' },
  keyText: { color: '#fff', fontSize: 26, fontWeight: '700' },
  hint: { color: '#64748b', fontSize: font.xs, textAlign: 'center', marginTop: space.sm },
  result: { borderRadius: 28, paddingVertical: 44, paddingHorizontal: space.xl, alignItems: 'center', gap: 10 },
  resultTitle: { color: '#fff', fontSize: font.xl, fontWeight: '800', textAlign: 'center' },
  resultText: { color: 'rgba(255,255,255,0.88)', fontSize: font.md, textAlign: 'center' },
})
