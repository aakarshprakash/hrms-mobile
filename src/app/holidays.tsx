import { useMemo } from 'react'
import { SectionList, StyleSheet, View } from 'react-native'
import { useQuery } from '@tanstack/react-query'
import { holidays, queryKeys } from '@/api/endpoints'
import { errorMessage } from '@/api/client'
import { Badge, Banner, Card, Empty, Text, ListSkeleton } from '@/components/ui'
import { colors, font, radius, space } from '@/theme'
import { MONTHS, isoDate, parseDay } from '@/lib/format'

/** This year's holidays for my branch, by month; past ones dimmed. */
export default function HolidaysScreen() {
  const year = new Date().getFullYear()
  const today = isoDate()
  const { data, isLoading, error } = useQuery({ queryKey: queryKeys.holidays(year), queryFn: () => holidays.year(year), staleTime: 60 * 60_000 })

  const sections = useMemo(() => {
    const byMonth = new Map<number, NonNullable<typeof data>>()
    for (const h of [...(data ?? [])].sort((a, b) => a.date.localeCompare(b.date))) {
      const m = parseDay(h.date).getMonth()
      byMonth.set(m, [...(byMonth.get(m) ?? []), h])
    }
    return [...byMonth.entries()].map(([m, rows]) => ({ title: MONTHS[m], data: rows }))
  }, [data])

  const next = (data ?? []).filter((h) => h.date.slice(0, 10) >= today).sort((a, b) => a.date.localeCompare(b.date))[0]

  return (
    <SectionList
      style={{ backgroundColor: colors.canvas }}
      sections={sections}
      keyExtractor={(h) => String(h.id)}
      stickySectionHeadersEnabled={false}
      renderSectionHeader={({ section }) => <Text variant="label" style={{ marginTop: space.lg, marginBottom: space.sm }}>{section.title}</Text>}
      renderItem={({ item }) => {
        const d = parseDay(item.date)
        const past = item.date.slice(0, 10) < today
        return (
          <View style={[styles.row, past && { opacity: 0.5 }]}>
            <View style={styles.date}>
              <Text style={{ fontSize: font.lg, fontWeight: '800', color: colors.brand }}>{d.getDate()}</Text>
              <Text style={{ fontSize: 11, fontWeight: '600', color: colors.textSecondary }}>{d.toLocaleDateString('en-IN', { weekday: 'short' })}</Text>
            </View>
            <Text variant="body" style={{ flex: 1, fontWeight: '600' }}>{item.name}</Text>
            {next?.id === item.id && <Badge label="Next" tone="success" />}
          </View>
        )
      }}
      ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
      ListHeaderComponent={error ? <Banner text={errorMessage(error)} /> : undefined}
      ListEmptyComponent={isLoading ? <ListSkeleton /> : <Card><Empty icon="sunny-outline" title={`No holidays for ${year}`} text="Your HR team hasn’t published the holiday calendar yet." /></Card>}
      contentContainerStyle={{ padding: space.lg, paddingTop: 0, paddingBottom: 32 }}
    />
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.surface, borderRadius: radius.md, padding: space.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  date: { width: 50, height: 50, borderRadius: radius.sm, backgroundColor: colors.brandSoft, alignItems: 'center', justifyContent: 'center' },
})
