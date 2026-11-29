import { Pressable, StyleSheet, View } from 'react-native'
import { router } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import type { TeamCounts } from '@/api/types'
import { colors, font, radius, space, tones, type Tone } from '@/theme'
import { Card, Row, Skeleton, Text } from './ui'

/** Home screen summary for managers and admins: today's strength and who is late, not in or away. Opens the Team tab. */
export function TeamTodayCard({ counts, loading, short = [], atRisk = [] }: { counts?: TeamCounts; loading: boolean; short?: string[]; atRisk?: string[] }) {
  if (loading && !counts) return <Skeleton height={136} style={{ borderRadius: radius.lg }} />
  if (!counts) return null
  const rate = counts.scheduled > 0 ? Math.round((counts.present / counts.scheduled) * 100) : null
  const pills: { label: string; value: number; tone: Tone }[] = [
    { label: 'Late', value: counts.late, tone: 'warning' },
    { label: 'Not in', value: counts.not_in, tone: 'danger' },
    { label: 'On leave', value: counts.on_leave, tone: 'violet' },
    ...(counts.outside > 0 ? [{ label: 'Outside', value: counts.outside, tone: 'danger' as Tone }] : []),
  ]

  return (
    <Pressable onPress={() => router.push('/team')} accessibilityRole="button" accessibilityLabel="Open team today">
      <Card style={{ gap: space.md }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Row gap={6}>
            <Ionicons name="people" size={16} color={colors.brand} />
            <Text variant="label" style={{ color: colors.text }}>Team today</Text>
          </Row>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Row>
        <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
          {counts.total === 0 ? <Text style={styles.big}>No staff<Text style={styles.of}>  no active employees yet</Text></Text>
            : counts.scheduled > 0 ? <Text style={styles.big}>{counts.present}<Text style={styles.of}> / {counts.scheduled} present</Text></Text>
              : <Text style={styles.big}>Day off<Text style={styles.of}>  {counts.off} off today</Text></Text>}
          {rate !== null && <Text style={{ fontSize: font.lg, fontWeight: '800', color: rate >= 90 ? colors.success : rate >= 70 ? colors.warning : colors.danger }}>{rate}%</Text>}
        </Row>
        <View style={styles.track}><View style={[styles.fill, { width: `${rate ?? 0}%` }]} /></View>
        <Row gap={space.sm} style={{ flexWrap: 'wrap' }}>
          {pills.map((p) => (
            <View key={p.label} style={[styles.pill, { backgroundColor: tones[p.tone].bg }]}>
              <Text style={{ color: tones[p.tone].fg, fontWeight: '800', fontSize: font.sm }}>{p.value}</Text>
              <Text style={{ color: tones[p.tone].fg, fontSize: font.xs, fontWeight: '600' }}>{p.label}</Text>
            </View>
          ))}
        </Row>
        {(short.length > 0 || atRisk.length > 0) && (
          <Row gap={8} style={[styles.alert, { backgroundColor: short.length ? colors.dangerSoft : colors.warningSoft }]}>
            <Ionicons name="warning" size={16} color={short.length ? colors.danger : colors.warning} />
            <Text style={{ flex: 1, color: short.length ? colors.danger : colors.warning, fontWeight: '700', fontSize: font.sm }} numberOfLines={2}>
              {short.length
                ? `Short-staffed: ${short.join(', ')}`
                : `At risk: ${atRisk.join(', ')}`}
            </Text>
          </Row>
        )}
      </Card>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  big: { fontSize: 28, fontWeight: '800', color: colors.text },
  of: { fontSize: font.sm, fontWeight: '600', color: colors.textSecondary },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.borderSoft, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: colors.success },
  alert: { borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: 8 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill },
})
