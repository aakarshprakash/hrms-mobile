import { memo, useMemo, useState } from 'react'
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { Ionicons } from '@expo/vector-icons'
import { attendance, queryKeys } from '@/api/endpoints'
import type { Attendance } from '@/api/types'
import { errorMessage } from '@/api/client'
import { useEmployeeId } from '@/store/auth'
import { Banner, Card, Empty, Row, Stat, StatusBadge, Text, ListSkeleton } from '@/components/ui'
import { colors, font, radius, space } from '@/theme'
import { formatMinutes, formatTime, monthLabel, parseDay } from '@/lib/format'

const DayRow = memo(function DayRow({ item }: { item: Attendance }) {
  const d = parseDay(item.date)
  const label = item.is_holiday ? item.holiday_name ?? 'Holiday' : null
  const noPunches = !item.check_in && !item.check_out
  const canFix = ['absent', 'late', 'half_day', 'early_exit'].includes(item.status) || (item.check_in && !item.check_out)
  return (
    <View style={styles.day}>
      <View style={styles.date}>
        <Text style={styles.dateNum}>{d.getDate()}</Text>
        <Text style={styles.dateDow}>{d.toLocaleDateString('en-IN', { weekday: 'short' })}</Text>
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <StatusBadge status={item.status} />
          {item.late_by_minutes ? <Text variant="caption" style={{ color: colors.warning }}>{item.late_by_minutes} min late</Text> : null}
        </Row>
        {label ? <Text variant="caption">{label}</Text> : noPunches ? (
          item.is_weekly_off ? null : <Text variant="caption">No punches recorded</Text>
        ) : (
          <Row gap={space.lg}>
            <Text variant="caption"><Text variant="caption" style={{ fontWeight: '700', color: colors.text }}>{formatTime(item.check_in)}</Text>  in</Text>
            <Text variant="caption"><Text variant="caption" style={{ fontWeight: '700', color: colors.text }}>{formatTime(item.check_out)}</Text>  out</Text>
            <Text variant="caption">{formatMinutes(item.worked_minutes)}</Text>
          </Row>
        )}
      </View>
      {canFix && (
        <Pressable hitSlop={10} onPress={() => router.push({ pathname: '/attendance/regularize', params: { date: item.date.slice(0, 10) } })} accessibilityLabel="Request a correction">
          <Ionicons name="create-outline" size={20} color={colors.brand} />
        </Pressable>
      )}
    </View>
  )
})

/** My month: summary counts and every day, newest first. */
export default function AttendanceScreen() {
  const employeeId = useEmployeeId()
  const now = new Date()
  const [cursor, setCursor] = useState({ year: now.getFullYear(), month: now.getMonth() + 1 })
  const isCurrent = cursor.year === now.getFullYear() && cursor.month === now.getMonth() + 1

  const { data, isLoading, error, refetch, isRefetching } = useQuery({
    queryKey: queryKeys.month(employeeId ?? 0, cursor.year, cursor.month),
    queryFn: () => attendance.list({ employee_id: employeeId!, year: cursor.year, month: cursor.month, per_page: 31 }).then((r) => r.data),
    enabled: !!employeeId,
  })

  const summary = useMemo(() => {
    const rows = data ?? []
    const count = (...s: string[]) => rows.filter((r) => s.includes(r.status)).length
    return { present: count('present', 'late', 'early_exit', 'half_day'), late: count('late'), absent: count('absent'), leave: count('on_leave') }
  }, [data])

  const step = (delta: number) => setCursor((c) => {
    const m = c.month + delta
    return m < 1 ? { year: c.year - 1, month: 12 } : m > 12 ? { year: c.year + 1, month: 1 } : { year: c.year, month: m }
  })

  const header = (
    <View style={{ gap: space.lg, marginBottom: space.md }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text variant="title">Attendance</Text>
        <Pressable onPress={() => router.push('/attendance/regularize')} style={styles.fix}>
          <Ionicons name="create-outline" size={16} color={colors.brand} />
          <Text style={{ color: colors.brand, fontWeight: '700', fontSize: font.sm }}>Correction</Text>
        </Pressable>
      </Row>
      <Row style={styles.month}>
        <Pressable onPress={() => step(-1)} hitSlop={12} accessibilityLabel="Previous month"><Ionicons name="chevron-back" size={22} color={colors.text} /></Pressable>
        <Text variant="subheading">{monthLabel(cursor.month, cursor.year)}</Text>
        <Pressable onPress={() => step(1)} hitSlop={12} disabled={isCurrent} accessibilityLabel="Next month">
          <Ionicons name="chevron-forward" size={22} color={isCurrent ? colors.border : colors.text} />
        </Pressable>
      </Row>
      <Card>
        <Row gap={0}>
          <Stat label="Present" value={summary.present} tone="success" />
          <Stat label="Late" value={summary.late} tone="warning" />
          <Stat label="Absent" value={summary.absent} tone="danger" />
          <Stat label="Leave" value={summary.leave} tone="violet" />
        </Row>
      </Card>
      {error && <Banner text={errorMessage(error)} />}
    </View>
  )

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.canvas }}>
      <FlatList
        data={data ?? []}
        keyExtractor={(r) => String(r.id)}
        renderItem={({ item }) => <DayRow item={item} />}
        ListHeaderComponent={header}
        ListEmptyComponent={isLoading ? <ListSkeleton /> : <Card><Empty icon="calendar-outline" title="No attendance yet" text="Days appear here once you punch or the month is processed." /></Card>}
        contentContainerStyle={{ padding: space.lg, paddingBottom: 32 }}
        ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} colors={[colors.brand]} />}
        initialNumToRender={12}
        windowSize={7}
      />
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  month: { justifyContent: 'space-between', backgroundColor: colors.surface, borderRadius: radius.md, paddingHorizontal: space.md, height: 48, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  fix: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, height: 34, borderRadius: radius.pill, backgroundColor: colors.brandSoft },
  day: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.surface, borderRadius: radius.md, padding: space.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  date: { width: 48, height: 52, borderRadius: radius.sm, backgroundColor: '#f1f5f9', alignItems: 'center', justifyContent: 'center' },
  dateNum: { fontSize: font.lg, fontWeight: '800', color: colors.text },
  dateDow: { fontSize: 11, fontWeight: '600', color: colors.textSecondary, textTransform: 'uppercase' },
})
