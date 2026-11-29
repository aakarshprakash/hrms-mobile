import { useEffect, useState } from 'react'
import { Alert, AppState, Linking, StyleSheet, View } from 'react-native'
import * as Location from 'expo-location'
import * as Haptics from 'expo-haptics'
import { Ionicons } from '@expo/vector-icons'
import { onlineManager, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { flushPunches, pendingPunches, queuePunch } from '@/lib/offlinePunches'
import { attendance, queryKeys } from '@/api/endpoints'
import { errorCode, errorMessage } from '@/api/client'
import { colors, font, radius, space } from '@/theme'
import { formatMinutes, formatTime, isoDate } from '@/lib/format'
import { Banner, Button, Card, Row, StatusBadge, Text } from './ui'

const NO_FIX = 'We couldn’t get your location. Move near a window or outdoors, check that location is on, and try again.'

/** A promise's value, or null once `ms` pass or it fails: the punch button never spins forever. */
function within<T>(p: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([p.catch(() => null), new Promise<null>((resolve) => setTimeout(() => resolve(null), ms))])
}

/**
 * The phone's position for the geo-fence check; asks for permission once. Tries a fix from the
 * last minute, then network-assisted (fast indoors), then GPS (works without Wi-Fi / mobile data
 * positioning), then a fix from the last few minutes. Fake-GPS ("mock location") apps are refused.
 */
async function currentPosition(): Promise<{ latitude: number; longitude: number } | null> {
  const { status, canAskAgain } = await Location.requestForegroundPermissionsAsync()
  if (status !== 'granted') {
    Alert.alert('Location needed',
      'Your organisation checks that you punch from your workplace. Allow location for PeopleNex to punch in.',
      canAskAgain ? [{ text: 'OK' }] : [{ text: 'Cancel', style: 'cancel' }, { text: 'Open settings', onPress: () => Linking.openSettings() }])
    return null
  }
  if (!(await Location.hasServicesEnabledAsync().catch(() => true))) {
    // Android shows its own "turn on location" dialog; declining it rejects.
    await Location.enableNetworkProviderAsync().catch(() => { throw new Error('Turn on location on your phone to punch.') })
  }

  const pos = await Location.getLastKnownPositionAsync({ maxAge: 60_000, requiredAccuracy: 150 }).catch(() => null)
    ?? await within(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), 10_000)
    ?? await within(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }), 15_000)
    ?? await Location.getLastKnownPositionAsync({ maxAge: 5 * 60_000, requiredAccuracy: 300 }).catch(() => null)
  if (!pos) throw new Error(NO_FIX)
  if (pos.mocked) throw new Error('A fake-location app is active on this phone. Turn it off (Developer options → mock location app) and try again.')
  return { latitude: pos.coords.latitude, longitude: pos.coords.longitude }
}

function useNow(everyMs: number) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), everyMs)
    return () => clearInterval(t)
  }, [everyMs])
  return now
}

/** The ticking clock re-renders only itself, not the whole card, every second. */
function LiveClock() {
  const now = useNow(1000)
  return (
    <Row gap={6} style={{ alignItems: 'flex-end', marginTop: 6 }}>
      <Text style={styles.clock}>{now.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })}</Text>
      <Text style={styles.seconds}>{String(now.getSeconds()).padStart(2, '0')}</Text>
    </Row>
  )
}

/**
 * Today's punch: live clock, in / out times and one big button. A punch is
 * only recorded online: the server stamps the time and checks the geo-fence,
 * so there is nothing to fake by changing the phone's clock.
 */
export function PunchCard({ employeeId }: { employeeId: number }) {
  const qc = useQueryClient()
  const now = useNow(30_000) // the worked-time counter and the date only need minute precision
  const today = isoDate(now)
  const [notice, setNotice] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null)
  const [phase, setPhase] = useState<'locating' | 'sending' | null>(null)

  const { data: record, isLoading } = useQuery({
    queryKey: queryKeys.today(employeeId, today),
    queryFn: () => attendance.list({ employee_id: employeeId, date: today, per_page: 1 }).then((r) => r.data[0] ?? null),
    refetchInterval: 5 * 60_000,
  })
  // Punches saved on this phone while offline, waiting to be sent.
  const { data: queued = [] } = useQuery({ queryKey: ['offline-punches', employeeId], queryFn: () => pendingPunches(employeeId), staleTime: Infinity })

  // Send waiting punches when the app opens and whenever the connection comes back.
  useEffect(() => {
    const flush = async () => {
      if (!(await pendingPunches(employeeId)).length) return
      const r = await flushPunches()
      void qc.invalidateQueries({ queryKey: ['offline-punches'] })
      if (r.sent) {
        void qc.invalidateQueries({ queryKey: ['attendance'] })
        void qc.invalidateQueries({ queryKey: ['team'] })
        setNotice({ tone: 'success', text: `${r.sent} punch${r.sent === 1 ? '' : 'es'} saved offline ${r.sent === 1 ? 'was' : 'were'} sent.` })
      }
      if (r.failed.length) setNotice({ tone: 'danger', text: `A punch saved offline was not accepted: ${r.failed[0].reason}` })
    }
    void flush()
    // Back online, back in the app, or every minute (Wi-Fi without internet never reports "back online").
    const stopOnline = onlineManager.subscribe((online) => { if (online) void flush() })
    const app = AppState.addEventListener('change', (s) => { if (s === 'active') void flush() })
    const tick = setInterval(() => void flush(), 60_000)
    return () => { stopOnline(); app.remove(); clearInterval(tick) }
  }, [employeeId, qc])

  const punch = useMutation({
    mutationFn: async (kind: 'in' | 'out') => {
      setNotice(null)
      setPhase('locating')
      const position = await currentPosition()
      if (!position) throw new Error('Location permission is needed to punch.')
      setPhase('sending')
      try {
        return { ...(await (kind === 'in' ? attendance.checkIn(position) : attendance.checkOut(position))), queued: false }
      } catch (e) {
        // No answer at all (no signal): keep the punch on the phone and send it later.
        if ((e as { response?: unknown })?.response) throw e
        await queuePunch({ kind, ...position, captured_at: new Date().toISOString(), employee_id: employeeId })
        return { message: 'No connection, so your punch is saved on this phone with its time and location. It will be sent automatically when you’re back online.', queued: true }
      }
    },
    onSettled: () => setPhase(null),
    onSuccess: (res) => {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      setNotice({ tone: 'success', text: res.message })
      if (res.queued) {
        void qc.invalidateQueries({ queryKey: ['offline-punches'] })
        return
      }
      void qc.invalidateQueries({ queryKey: ['attendance'] })
      void qc.invalidateQueries({ queryKey: ['team'] })
    },
    onError: (e) => {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
      setNotice({
        tone: 'danger',
        text: errorCode(e) === 'OUTSIDE_GEOFENCE' ? `${errorMessage(e)} Move closer to your workplace and try again.` : errorMessage(e),
      })
    },
  })

  const confirmOut = () => Alert.alert('Punch out?', 'This records the end of your working day.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Punch out', style: 'destructive', onPress: () => punch.mutate('out') },
  ])

  // A punch waiting on the phone counts, so the button moves on (in → out) even offline.
  const queuedIn = queued.find((p) => p.kind === 'in')
  const queuedOut = queued.find((p) => p.kind === 'out')
  const checkedIn = !!record?.check_in || !!queuedIn
  const checkedOut = !!record?.check_out || !!queuedOut
  const date = now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })

  // Running total since punch-in, until the server's worked minutes take over.
  const inAt = record?.check_in ?? queuedIn?.captured_at ?? null
  const outAt = record?.check_out ? null : queuedOut?.captured_at ?? null // a punch-out still on the phone
  const runningMinutes = checkedIn && inAt && (!checkedOut || outAt)
    ? Math.max(0, Math.floor(((outAt ? new Date(outAt) : now).getTime() - new Date(inAt).getTime()) / 60000)) : record?.worked_minutes ?? null

  return (
    <Card padded={false} style={{ overflow: 'hidden' }}>
      <View style={styles.hero}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={styles.heroDate}>{date}</Text>
          {record ? <StatusBadge status={record.status} /> : !isLoading && (
            <View style={styles.idle}><Text style={styles.idleText}>Not punched in</Text></View>
          )}
        </Row>
        <LiveClock />
      </View>

      <Row style={styles.times} gap={0}>
        <TimeCell icon="log-in-outline" label={record?.check_in || !queuedIn ? 'Punch in' : 'In (to send)'} value={formatTime(record?.check_in ?? queuedIn?.captured_at)} />
        <View style={styles.sep} />
        <TimeCell icon="log-out-outline" label={record?.check_out || !queuedOut ? 'Punch out' : 'Out (to send)'} value={formatTime(record?.check_out ?? queuedOut?.captured_at)} />
        <View style={styles.sep} />
        <TimeCell icon="time-outline" label="Worked" value={checkedIn && !checkedOut && runningMinutes === 0 ? '0m' : formatMinutes(runningMinutes)} />
      </Row>

      <View style={{ padding: space.lg, paddingTop: 4, gap: space.md }}>
        {notice && <Banner tone={notice.tone} text={notice.text} />}
        {queued.length > 0 && !notice && (
          <Banner tone="warning" icon="cloud-offline-outline"
            text={`${queued.length} punch${queued.length === 1 ? '' : 'es'} saved on this phone, waiting for a connection to send.`} />
        )}
        {checkedOut ? (
          <Row style={styles.done}>
            <Ionicons name="checkmark-circle" size={20} color={colors.success} />
            <Text style={{ color: colors.success, fontWeight: '700' }}>Done for today</Text>
          </Row>
        ) : (
          <Button
            size="lg"
            title={checkedIn ? 'Punch out' : 'Punch in'}
            icon={checkedIn ? 'log-out-outline' : 'finger-print'}
            variant={checkedIn ? 'danger' : 'primary'}
            loading={punch.isPending}
            loadingText={phase === 'locating' ? 'Getting your location…' : 'Recording punch…'}
            disabled={isLoading}
            onPress={() => (checkedIn ? confirmOut() : punch.mutate('in'))}
          />
        )}
        <Row gap={6} style={{ justifyContent: 'center' }}>
          <Ionicons name="location-outline" size={13} color={colors.textMuted} />
          <Text variant="muted" style={{ fontSize: font.xs }}>Your location is checked when you punch</Text>
        </Row>
      </View>
    </Card>
  )
}

function TimeCell({ icon, label, value }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 3 }}>
      <Row gap={4}>
        <Ionicons name={icon} size={13} color={colors.textMuted} />
        <Text variant="caption">{label}</Text>
      </Row>
      <Text style={{ fontSize: font.md, fontWeight: '700' }}>{value}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.brand, paddingHorizontal: space.lg, paddingTop: space.lg, paddingBottom: space.xl },
  heroDate: { color: 'rgba(255,255,255,0.85)', fontSize: font.sm, fontWeight: '600' },
  clock: { color: '#fff', fontSize: 40, fontWeight: '800', letterSpacing: -1, fontVariant: ['tabular-nums'] },
  seconds: { color: 'rgba(255,255,255,0.7)', fontSize: font.lg, fontWeight: '700', marginBottom: 7, fontVariant: ['tabular-nums'] },
  times: { paddingVertical: space.lg },
  sep: { width: StyleSheet.hairlineWidth, height: 30, backgroundColor: colors.border },
  idle: { backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 },
  idleText: { color: '#fff', fontSize: font.xs, fontWeight: '700' },
  done: { justifyContent: 'center', height: 54, borderRadius: radius.md, backgroundColor: colors.successSoft },
})
