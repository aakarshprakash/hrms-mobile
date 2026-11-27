import { useEffect, useState } from 'react'
import { Alert, Linking, StyleSheet, View } from 'react-native'
import * as Location from 'expo-location'
import * as Haptics from 'expo-haptics'
import { Ionicons } from '@expo/vector-icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { attendance, queryKeys } from '@/api/endpoints'
import { errorCode, errorMessage } from '@/api/client'
import { colors, font, radius, space } from '@/theme'
import { formatMinutes, formatTime, isoDate } from '@/lib/format'
import { Banner, Button, Card, Row, StatusBadge, Text } from './ui'

const LOCATION_TIMEOUT_MS = 20_000

/** The phone's position for the geo-fence check; asks for permission once. Balanced accuracy is plenty for a workplace radius and fixes much faster than GPS-only. */
async function currentPosition(): Promise<{ latitude: number; longitude: number } | null> {
  const { status, canAskAgain } = await Location.requestForegroundPermissionsAsync()
  if (status !== 'granted') {
    Alert.alert('Location needed',
      'Your organisation checks that you punch from your workplace. Allow location for PeopleNex to punch in.',
      canAskAgain ? [{ text: 'OK' }] : [{ text: 'Cancel', style: 'cancel' }, { text: 'Open settings', onPress: () => Linking.openSettings() }])
    return null
  }
  // A recent fix is fine; otherwise ask for a fresh one, but never leave the button spinning forever.
  const recent = await Location.getLastKnownPositionAsync({ maxAge: 60_000, requiredAccuracy: 150 }).catch(() => null)
  const pos = recent ?? await Promise.race([
    Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error('We couldn’t get your location. Move to an open area, check that location is on, and try again.')), LOCATION_TIMEOUT_MS)),
  ])
  return { latitude: pos.coords.latitude, longitude: pos.coords.longitude }
}

function useClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])
  return now
}

/**
 * Today's punch: live clock, in / out times and one big button. A punch is
 * only recorded online: the server stamps the time and checks the geo-fence,
 * so there is nothing to fake by changing the phone's clock.
 */
export function PunchCard({ employeeId }: { employeeId: number }) {
  const qc = useQueryClient()
  const now = useClock()
  const today = isoDate(now)
  const [notice, setNotice] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null)
  const [phase, setPhase] = useState<'locating' | 'sending' | null>(null)

  const { data: record, isLoading } = useQuery({
    queryKey: queryKeys.today(employeeId, today),
    queryFn: () => attendance.list({ employee_id: employeeId, date: today, per_page: 1 }).then((r) => r.data[0] ?? null),
    refetchInterval: 5 * 60_000,
  })

  const punch = useMutation({
    mutationFn: async (kind: 'in' | 'out') => {
      setNotice(null)
      setPhase('locating')
      const position = await currentPosition()
      if (!position) throw new Error('Location permission is needed to punch.')
      setPhase('sending')
      return kind === 'in' ? attendance.checkIn(position) : attendance.checkOut(position)
    },
    onSettled: () => setPhase(null),
    onSuccess: (res) => {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      setNotice({ tone: 'success', text: res.message })
      void qc.invalidateQueries({ queryKey: ['attendance'] })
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

  const checkedIn = !!record?.check_in
  const checkedOut = !!record?.check_out
  const time = now.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })
  const seconds = String(now.getSeconds()).padStart(2, '0')
  const date = now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })

  // Running total since punch-in, until the server's worked minutes take over.
  const runningMinutes = checkedIn && !checkedOut && record?.check_in
    ? Math.max(0, Math.floor((now.getTime() - new Date(record.check_in).getTime()) / 60000)) : record?.worked_minutes ?? null

  return (
    <Card padded={false} style={{ overflow: 'hidden' }}>
      <View style={styles.hero}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={styles.heroDate}>{date}</Text>
          {record ? <StatusBadge status={record.status} /> : !isLoading && (
            <View style={styles.idle}><Text style={styles.idleText}>Not punched in</Text></View>
          )}
        </Row>
        <Row gap={6} style={{ alignItems: 'flex-end', marginTop: 6 }}>
          <Text style={styles.clock}>{time}</Text>
          <Text style={styles.seconds}>{seconds}</Text>
        </Row>
      </View>

      <Row style={styles.times} gap={0}>
        <TimeCell icon="log-in-outline" label="Punch in" value={formatTime(record?.check_in)} />
        <View style={styles.sep} />
        <TimeCell icon="log-out-outline" label="Punch out" value={formatTime(record?.check_out)} />
        <View style={styles.sep} />
        <TimeCell icon="time-outline" label="Worked" value={formatMinutes(runningMinutes)} />
      </Row>

      <View style={{ padding: space.lg, paddingTop: 4, gap: space.md }}>
        {notice && <Banner tone={notice.tone} text={notice.text} />}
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
