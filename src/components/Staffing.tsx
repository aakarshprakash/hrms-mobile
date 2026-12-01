import { memo, useMemo, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useQuery } from '@tanstack/react-query'
import { Ionicons } from '@expo/vector-icons'
import { coverage, queryKeys } from '@/api/endpoints'
import type { CoverageStatus, CoverageTeam } from '@/api/types'
import { colors, font, radius, space, tones, type Tone } from '@/theme'
import { formatDay, parseDay, titleCase } from '@/lib/format'
import { Badge, Card, Row, Skeleton, Text } from './ui'

export const COVERAGE: Record<CoverageStatus, { label: string; tone: Tone; rank: number }> = {
  short: { label: 'Short', tone: 'danger', rank: 0 },
  at_risk: { label: 'At risk', tone: 'warning', rank: 1 },
  ok: { label: 'Covered', tone: 'success', rank: 2 },
}

const names = (list: { name: string }[], max = 4) =>
  list.slice(0, max).map((p) => titleCase(p.name)).join(', ') + (list.length > max ? ` +${list.length - max}` : '')

const TeamRow = memo(function TeamRow({ t, open, onToggle }: { t: CoverageTeam; open: boolean; onToggle: (k: string) => void }) {
  const s = COVERAGE[t.status]
  const line = t.off_day ? 'Day off for this team'
    : [`${t.present} in`, `${t.expected} expected`, t.on_leave ? `${t.on_leave} on leave` : null, t.not_in ? `${t.not_in} not in` : null].filter(Boolean).join(' · ')
  const hasPeople = t.people_not_in.length + t.people_on_leave.length > 0
  return (
    <Pressable onPress={() => hasPeople && onToggle(t.key)} style={styles.team} accessibilityRole="button" accessibilityLabel={`${t.name}: ${t.off_day ? 'day off' : s.label}`}>
      <View style={[styles.bar, { backgroundColor: t.off_day ? colors.border : tones[s.tone].fg }]} />
      <View style={{ flex: 1, gap: 2 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text variant="body" style={{ fontWeight: '700', flex: 1 }} numberOfLines={1}>{t.name}</Text>
          {t.off_day ? <Badge label="Day off" tone="neutral" /> : (
            <>
              <Text style={{ fontWeight: '800', color: tones[s.tone].fg }}>{t.present}/{t.min_present}</Text>
              <Badge label={s.label} tone={s.tone} />
            </>
          )}
        </Row>
        <Text variant="caption" numberOfLines={1}>{line}{t.check_at ? ` · checked ${t.check_at}` : ''}</Text>
        {open && (
          <View style={{ gap: 2, marginTop: 4 }}>
            {t.people_not_in.length > 0 && <Text variant="caption"><Text variant="caption" style={{ fontWeight: '700', color: colors.danger }}>Not in: </Text>{names(t.people_not_in, 12)}</Text>}
            {t.people_on_leave.length > 0 && (
              <Text variant="caption"><Text variant="caption" style={{ fontWeight: '700', color: colors.violet }}>On leave: </Text>
                {t.people_on_leave.slice(0, 12).map((p) => `${titleCase(p.name)}${p.pending ? ' (pending)' : ''}`).join(', ')}</Text>
            )}
          </View>
        )}
      </View>
      {hasPeople && <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={colors.textMuted} />}
    </Pressable>
  )
})

/**
 * Minimum staffing for the managers and admins: today, team by team (short teams first), and the
 * next two weeks with approved and pending leave counted, so a gap is seen before it happens.
 * Teams and minimums come from the coverage rules set on the web.
 */
export function Staffing({ branchId }: { branchId: number | null }) {
  const [open, setOpen] = useState<string | null>(null)
  const today = useQuery({ queryKey: queryKeys.coverageToday(branchId), queryFn: () => coverage.today(branchId), refetchInterval: 2 * 60_000 })
  const ahead = useQuery({ queryKey: queryKeys.coverageForecast(branchId), queryFn: () => coverage.forecast(branchId, 14), staleTime: 5 * 60_000 })

  const teams = useMemo(() => (today.data?.teams ?? []).filter((t) => t.min_present !== null)
    .sort((a, b) => COVERAGE[a.status].rank - COVERAGE[b.status].rank), [today.data])

  // The coming days: worst status per day, and the gaps to list.
  const days = useMemo(() => {
    const f = ahead.data
    if (!f) return { cells: [], gaps: [] as { date: string; rule: string; expected: number; required: number; away: string }[] }
    const cells = f.dates.map((date) => {
      const statuses = f.rules.map((r) => r.days[date]).filter((d) => d && !d.off_day).map((d) => d.status)
      const worst = statuses.includes('short') ? 'short' : statuses.includes('at_risk') ? 'at_risk' : statuses.length ? 'ok' : null
      return { date, worst: worst as CoverageStatus | null }
    })
    const gaps = f.dates.flatMap((date) => f.rules.filter((r) => r.days[date]?.status === 'short' && !r.days[date]?.off_day).map((r) => ({
      date, rule: r.name, expected: r.days[date].expected, required: r.min_present,
      away: r.days[date].people_on_leave.map((p) => `${titleCase(p.name)}${p.pending ? ' (pending)' : ''}`).join(', '),
    })))
    return { cells, gaps }
  }, [ahead.data])

  if (today.isLoading) return <Skeleton height={120} style={{ borderRadius: radius.lg }} />
  if (today.error) return null

  if (teams.length === 0 && !(ahead.data?.rules.length)) {
    return (
      <Card style={{ gap: 6 }}>
        <Row gap={8}>
          <Ionicons name="shield-checkmark-outline" size={18} color={colors.brand} />
          <Text variant="subheading">Minimum staffing</Text>
        </Row>
        <Text variant="caption">
          Set how many people each team needs (on the web: Attendance → Team coverage). This screen then shows which teams are short
          today and in the next two weeks, warns before you approve leave that leaves a team short, and alerts you when a team is below its minimum.
        </Text>
      </Card>
    )
  }

  const short = teams.filter((t) => t.status === 'short').length
  const risk = teams.filter((t) => t.status === 'at_risk').length
  const allOff = teams.every((t) => t.off_day)

  return (
    <Card padded={false} style={{ overflow: 'hidden' }}>
      <Row style={styles.head}>
        <Row gap={8} style={{ flex: 1 }}>
          <Ionicons name="shield-checkmark-outline" size={18} color={short ? colors.danger : colors.brand} />
          <Text variant="subheading">Staffing today</Text>
        </Row>
        {short ? <Badge label={`${short} short`} tone="danger" /> : risk ? <Badge label={`${risk} at risk`} tone="warning" />
          : allOff ? <Badge label="Day off" tone="neutral" /> : <Badge label="All covered" tone="success" icon="checkmark" />}
      </Row>

      {teams.map((t) => <TeamRow key={t.key} t={t} open={open === t.key} onToggle={(k) => setOpen((o) => (o === k ? null : k))} />)}

      {days.cells.length > 0 && (
        <View style={styles.ahead}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text variant="label">Next 14 days</Text>
            <Text variant="caption" style={{ color: days.gaps.length ? colors.danger : colors.success, fontWeight: '700' }}>
              {days.gaps.length ? `${new Set(days.gaps.map((g) => g.date)).size} day(s) short` : 'No gaps expected'}
            </Text>
          </Row>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
            {days.cells.map((c) => {
              const d = parseDay(c.date)
              const tone = c.worst ? tones[COVERAGE[c.worst].tone] : null
              return (
                <View key={c.date} style={[styles.cell, tone && c.worst !== 'ok' ? { backgroundColor: tone.bg, borderColor: tone.fg } : null]}>
                  <Text style={styles.dow}>{d.toLocaleDateString('en-IN', { weekday: 'narrow' })}</Text>
                  <Text style={[styles.num, tone && c.worst !== 'ok' ? { color: tone.fg } : null]}>{d.getDate()}</Text>
                  <View style={[styles.dot, { backgroundColor: c.worst ? tones[COVERAGE[c.worst].tone].fg : colors.border }]} />
                </View>
              )
            })}
          </ScrollView>
          {days.gaps.slice(0, 5).map((g) => (
            <Text key={`${g.date}-${g.rule}`} variant="caption">
              <Text variant="caption" style={{ fontWeight: '700', color: colors.danger }}>{formatDay(g.date, { weekday: 'short', day: 'numeric', month: 'short' })}</Text>
              {` · ${g.rule} ${g.expected}/${g.required} expected`}{g.away ? ` · away: ${g.away}` : ''}
            </Text>
          ))}
          {days.gaps.length > 5 && <Text variant="muted" style={{ fontSize: font.xs }}>+{days.gaps.length - 5} more</Text>}
        </View>
      )}
    </Card>
  )
}

const styles = StyleSheet.create({
  head: { justifyContent: 'space-between', paddingHorizontal: space.lg, paddingTop: space.lg, paddingBottom: space.sm },
  team: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 10, paddingRight: space.lg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  bar: { width: 4, alignSelf: 'stretch', borderTopRightRadius: 2, borderBottomRightRadius: 2 },
  ahead: { gap: space.sm, padding: space.lg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, backgroundColor: '#fbfcfe' },
  cell: { width: 38, paddingVertical: 6, borderRadius: radius.sm, alignItems: 'center', gap: 2, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  dow: { fontSize: 10, fontWeight: '700', color: colors.textMuted },
  num: { fontSize: font.base, fontWeight: '800', color: colors.text },
  dot: { width: 6, height: 6, borderRadius: 3 },
})
