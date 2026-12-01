import { memo, useCallback, useDeferredValue, useMemo, useState } from 'react'
import { FlatList, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Ionicons } from '@expo/vector-icons'
import { queryKeys, team } from '@/api/endpoints'
import { errorMessage } from '@/api/client'
import type { TeamCounts, TeamMember, TeamPunch } from '@/api/types'
import { Avatar, Badge, Banner, Card, Chip, Empty, Input, ListSkeleton, Row, StatusBadge, Text } from '@/components/ui'
import { Staffing } from '@/components/Staffing'
import { colors, font, radius, space, type Tone } from '@/theme'
import { formatDay, formatMinutes, formatTime, isoDate, parseDay, titleCase } from '@/lib/format'

type Filter = 'all' | 'present' | 'late' | 'not_in' | 'on_leave' | 'outside'

const FILTERS: { key: Filter; label: string; count: (c: TeamCounts) => number; tone: Tone }[] = [
  { key: 'all', label: 'All', count: (c) => c.total, tone: 'brand' },
  { key: 'present', label: 'Present', count: (c) => c.present, tone: 'success' },
  { key: 'late', label: 'Late', count: (c) => c.late, tone: 'warning' },
  { key: 'not_in', label: 'Not in', count: (c) => c.not_in, tone: 'danger' },
  { key: 'on_leave', label: 'On leave', count: (c) => c.on_leave, tone: 'violet' },
  { key: 'outside', label: 'Outside fence', count: (c) => c.outside, tone: 'danger' },
]

const matches = (m: TeamMember, f: Filter) =>
  f === 'all' ? true
    : f === 'present' ? m.status === 'present' || m.status === 'late'
      : f === 'outside' ? m.outside
        : m.status === f

const ORDER: Record<TeamMember['status'], number> = { not_in: 1, late: 2, present: 3, on_leave: 4, off: 5 }
/** Sort key; Array.sort is stable, so the server's name order holds within a group. */
const rank = (m: TeamMember) => (m.outside ? 0 : ORDER[m.status] ?? 6)

const mapUrl = (p: TeamPunch) => `https://www.google.com/maps/search/?api=1&query=${p.latitude},${p.longitude}`

const SOURCE: Record<string, string> = { mobile: 'App', web: 'Web', kiosk: 'Kiosk', biometric: 'Device', regularization: 'Correction', import: 'Import', backfill: 'Import' }

function distance(m: number) {
  return m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${m} m`
}

/** One punch: time, where from, and a link to the spot on the map. */
function PunchLine({ p }: { p: TeamPunch }) {
  const hasSpot = p.latitude !== null && p.longitude !== null
  const where = p.site ? `${p.site}${p.distance_m !== null ? ` · ${distance(p.distance_m)} away` : ''}` : hasSpot ? 'Location recorded' : 'No location'
  return (
    <Row gap={space.md} style={styles.punch}>
      <Ionicons name={p.direction === 'out' ? 'log-out-outline' : 'log-in-outline'} size={18} color={p.direction === 'out' ? colors.danger : colors.success} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="body" style={{ fontWeight: '700' }}>
          {p.direction === 'out' ? 'Out' : p.direction === 'in' ? 'In' : 'Punch'} · {formatTime(p.at)}
          <Text variant="caption">  {SOURCE[p.source] ?? p.source}{p.offline ? ' · sent later' : ''}</Text>
        </Text>
        <Row gap={6}>
          <Text variant="caption" numberOfLines={1} style={{ flexShrink: 1 }}>{where}</Text>
          {p.outside && <Badge label="Outside" tone="danger" />}
          {p.exempt && <Badge label="Anywhere" tone="neutral" />}
        </Row>
      </View>
      {hasSpot && (
        <Pressable onPress={() => void Linking.openURL(mapUrl(p))} hitSlop={8} style={styles.mapBtn} accessibilityLabel="Open on map">
          <Ionicons name="map-outline" size={16} color={colors.brand} />
          <Text style={{ color: colors.brand, fontWeight: '700', fontSize: font.xs }}>Map</Text>
        </Pressable>
      )}
    </Row>
  )
}

const MemberRow = memo(function MemberRow({ m, open, past, onToggle }: { m: TeamMember; open: boolean; past: boolean; onToggle: (id: number) => void }) {
  const line = m.status === 'on_leave'
    ? `${m.leave?.type ?? 'On leave'}${m.leave ? ` · back ${formatDay(m.leave.back_on, { day: 'numeric', month: 'short' })}` : ''}`
    : m.status === 'off' ? (m.off_reason ?? 'Off')
      : m.check_in ? `In ${formatTime(m.check_in)} · Out ${formatTime(m.check_out)}${m.worked_minutes ? ` · ${formatMinutes(m.worked_minutes)}` : ''}`
        : past ? 'No punch' : 'No punch yet'
  const pinColor = m.outside ? colors.danger : m.punches.some((p) => p.latitude !== null) ? colors.success : null

  return (
    <View style={styles.member}>
      <Pressable onPress={() => onToggle(m.id)} android_ripple={{ color: 'rgba(0,0,0,0.04)' }} style={styles.memberHead}>
        <Avatar name={m.name} size={40} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="body" style={{ fontWeight: '700' }} numberOfLines={1}>{titleCase(m.name)}</Text>
          <Text variant="caption" numberOfLines={1}>{line}</Text>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 4 }}>
          <StatusBadge status={past && m.status === 'not_in' ? 'absent' : m.status} />
          <Row gap={4}>
            {m.late_by_minutes ? <Text variant="caption" style={{ color: colors.warning }}>{m.late_by_minutes}m late</Text> : null}
            {pinColor && <Ionicons name="location" size={14} color={pinColor} />}
          </Row>
        </View>
      </Pressable>
      {open && (
        <View style={styles.detail}>
          <Text variant="caption">{[m.designation, m.department, m.branch].filter(Boolean).join(' · ') || m.employee_code}</Text>
          {m.punches.length === 0
            ? <Text variant="muted">No punches recorded for this day.</Text>
            : m.punches.map((p, i) => <PunchLine key={`${p.at}-${i}`} p={p} />)}
          {!!m.phone && (
            <Pressable onPress={() => void Linking.openURL(`tel:${m.phone}`)} style={styles.call} accessibilityLabel={`Call ${m.name}`}>
              <Ionicons name="call-outline" size={16} color={colors.brand} />
              <Text style={{ color: colors.brand, fontWeight: '700', fontSize: font.sm }}>Call {m.phone}</Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  )
})

/**
 * Team today, for managers, branch admins, HR and admins: strength, who is late, not in or on
 * leave, and where every punch came from. Past days by the arrows; one branch at a time if
 * the viewer has several.
 */
export default function TeamScreen() {
  const qc = useQueryClient()
  const [date, setDate] = useState<string | null>(null) // null = the server's today
  const [branchId, setBranchId] = useState<number | null>(null)
  const [filter, setFilter] = useState<Filter>('all')
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState<number | null>(null)
  const term = useDeferredValue(search.trim().toLowerCase())

  const { data, isLoading, error, isRefetching } = useQuery({
    queryKey: queryKeys.team(date ?? 'today', branchId),
    queryFn: () => team.today({ date: date ?? undefined, branchId }),
    refetchInterval: date ? false : 2 * 60_000,
  })

  // Exceptions first (outside the fence, not in, late), then present, leave and off; by name within each.
  const people = useMemo(() => (data?.people ?? [])
    .filter((m) => matches(m, filter) && (!term || m.name.toLowerCase().includes(term) || m.employee_code.toLowerCase().includes(term)))
    .sort((a, b) => rank(a) - rank(b)), [data, filter, term])

  const toggle = useCallback((id: number) => setOpen((o) => (o === id ? null : id)), [])

  const shown = data?.date ?? date ?? isoDate()
  const isToday = !date || date === data?.today
  const step = (delta: number) => {
    const d = parseDay(shown)
    d.setDate(d.getDate() + delta)
    const next = isoDate(d)
    setDate(data?.today && next >= data.today ? null : next)
    setOpen(null)
  }

  const c = data?.counts
  const rate = c && c.scheduled > 0 ? Math.round((c.present / c.scheduled) * 100) : null

  const header = (
    <View style={{ gap: space.md, marginBottom: space.md }}>
      <Text variant="title">Team</Text>

      <Row style={styles.day}>
        <Pressable onPress={() => step(-1)} hitSlop={12} accessibilityLabel="Previous day"><Ionicons name="chevron-back" size={22} color={colors.text} /></Pressable>
        {isToday ? (
          <Text variant="subheading">Today · {formatDay(shown, { day: 'numeric', month: 'short' })}</Text>
        ) : (
          <Pressable onPress={() => { setDate(null); setOpen(null) }} hitSlop={8} style={{ alignItems: 'center' }} accessibilityLabel="Back to today">
            <Text variant="subheading">{formatDay(shown, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</Text>
            <Text style={{ color: colors.brand, fontWeight: '700', fontSize: font.xs }}>Back to today</Text>
          </Pressable>
        )}
        <Pressable onPress={() => step(1)} hitSlop={12} disabled={isToday} accessibilityLabel="Next day">
          <Ionicons name="chevron-forward" size={22} color={isToday ? colors.border : colors.text} />
        </Pressable>
      </Row>

      {(data?.branches.length ?? 0) > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
          <Chip label="All branches" active={branchId === null} onPress={() => setBranchId(null)} />
          {data!.branches.map((b) => <Chip key={b.id} label={b.name} active={branchId === b.id} onPress={() => setBranchId(b.id)} />)}
        </ScrollView>
      )}

      {error && <Banner text={errorMessage(error)} />}

      {c && (
        <Card style={{ gap: space.md }}>
          <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
            <View>
              <Text variant="caption">Strength</Text>
              {c.total === 0 ? <Text style={styles.big}>No staff<Text style={styles.of}>  no active employees here</Text></Text>
                : c.scheduled > 0 ? <Text style={styles.big}>{c.present}<Text style={styles.of}> / {c.scheduled} present</Text></Text>
                  : <Text style={styles.big}>Day off<Text style={styles.of}>  no one scheduled</Text></Text>}
            </View>
            {rate !== null && <Text style={[styles.rate, { color: rate >= 90 ? colors.success : rate >= 70 ? colors.warning : colors.danger }]}>{rate}%</Text>}
          </Row>
          <View style={styles.track}><View style={[styles.fill, { width: `${rate ?? 0}%` }]} /></View>
          <Text variant="muted" style={{ fontSize: font.xs }}>
            {c.total} active · {c.on_leave} on leave · {c.off} off{isToday ? ' today' : ''}{c.late ? ` · ${c.late} late` : ''}
          </Text>
        </Card>
      )}

      {/* Minimum staffing is about today and what's coming, not past days. */}
      {isToday && <Staffing branchId={branchId} />}

      {c && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
          {FILTERS.filter((f) => f.key !== 'outside' || c.outside > 0).map((f) => (
            <Chip key={f.key} label={`${!isToday && f.key === 'not_in' ? 'Absent' : f.label} ${f.count(c)}`} tone={f.tone} active={filter === f.key} onPress={() => setFilter(f.key)} />
          ))}
        </ScrollView>
      )}

      {(data?.people?.length ?? 0) > 8 && (
        <Input value={search} onChangeText={setSearch} placeholder="Search name or employee code" autoCorrect={false} returnKeyType="search" />
      )}
    </View>
  )

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.canvas }}>
      <FlatList
        data={people}
        keyExtractor={(m) => String(m.id)}
        renderItem={({ item }) => <MemberRow m={item} open={open === item.id} past={!isToday} onToggle={toggle} />}
        extraData={open}
        ListHeaderComponent={header}
        ListEmptyComponent={isLoading ? <ListSkeleton rows={6} height={64} /> : (
          <Card><Empty icon="people-outline" title={filter === 'all' && !term ? 'No one to show' : 'No matches'}
            text={filter === 'all' && !term ? 'People you manage appear here.' : 'Try another filter or search.'} /></Card>
        )}
        ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
        contentContainerStyle={{ padding: space.lg, paddingBottom: 32 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void qc.invalidateQueries({ queryKey: ['team'] })} colors={[colors.brand]} />}
        initialNumToRender={14}
        windowSize={9}
      />
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  day: { justifyContent: 'space-between', backgroundColor: colors.surface, borderRadius: radius.md, paddingHorizontal: space.md, height: 48, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  big: { fontSize: 30, fontWeight: '800', color: colors.text },
  of: { fontSize: font.base, fontWeight: '600', color: colors.textSecondary },
  rate: { fontSize: font.xl, fontWeight: '800' },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.borderSoft, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: colors.success },
  member: { backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, overflow: 'hidden' },
  memberHead: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md },
  detail: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, padding: space.md, gap: space.sm, backgroundColor: '#fbfcfe' },
  punch: { paddingVertical: 4 },
  mapBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, height: 30, borderRadius: radius.pill, backgroundColor: colors.brandSoft },
  call: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingHorizontal: 12, height: 34, borderRadius: radius.pill, backgroundColor: colors.brandSoft, marginTop: 4 },
})
