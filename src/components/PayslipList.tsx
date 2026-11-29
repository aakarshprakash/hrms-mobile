import { useMemo } from 'react'
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native'
import { router } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { Ionicons } from '@expo/vector-icons'
import { payslips, queryKeys } from '@/api/endpoints'
import { errorMessage } from '@/api/client'
import type { Payslip } from '@/api/types'
import { colors, font, radius, space } from '@/theme'
import { MONTHS, money } from '@/lib/format'
import { payslipView } from '@/lib/payslip'
import { Banner, Card, Empty, ListSkeleton, Row, Text } from './ui'

const runOf = (p: Payslip) => p.payroll_run ?? p.payrollRun
/** Pay period order (a re-run of an older month is created later but still belongs to that month). */
const period = (p: Payslip) => { const r = runOf(p); return r ? r.year * 100 + r.month : 0 }

/** My published payslips, newest pay period first; the latest one highlighted. Used by the Pay tab and the Payslips screen. */
export function PayslipList({ title }: { title?: string }) {
  const { data, isLoading, error, refetch, isRefetching } = useQuery({ queryKey: queryKeys.payslips, queryFn: () => payslips.list().then((r) => r.data) })
  const sorted = useMemo(() => [...(data ?? [])].sort((a, b) => period(b) - period(a) || b.id - a.id), [data])
  const [latest, ...rest] = sorted
  const latestView = latest ? payslipView(latest) : null
  const latestRun = latest ? runOf(latest) : null

  const header = (
    <View style={{ gap: space.lg, marginBottom: space.md }}>
      {!!title && <Text variant="title">{title}</Text>}
      {error && <Banner text={errorMessage(error)} />}
      {latest && latestView && (
        <Pressable onPress={() => router.push(`/payslip/${latest.id}`)} accessibilityRole="button">
          <View style={styles.hero}>
            <Text style={styles.heroLabel}>{latestRun ? `${MONTHS[latestRun.month - 1]} ${latestRun.year}` : 'Latest'} · Net pay</Text>
            <Text style={styles.heroValue}>{money(latestView.net, latest.currency_code)}</Text>
            <Row gap={space.xl} style={{ marginTop: 10 }}>
              <View><Text style={styles.heroSmall}>Gross</Text><Text style={styles.heroSmallValue}>{money(latestView.gross, latest.currency_code)}</Text></View>
              <View><Text style={styles.heroSmall}>Deductions</Text><Text style={styles.heroSmallValue}>{money(latestView.totalDeductions, latest.currency_code)}</Text></View>
            </Row>
            <Row gap={4} style={{ marginTop: 14 }}>
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: font.sm }}>View payslip</Text>
              <Ionicons name="arrow-forward" size={15} color="#fff" />
            </Row>
          </View>
        </Pressable>
      )}
      {rest.length > 0 && <Text variant="subheading">Earlier</Text>}
    </View>
  )

  return (
    <FlatList
      data={rest}
      keyExtractor={(p) => String(p.id)}
      renderItem={({ item }) => {
        const run = runOf(item)
        return (
          <Pressable onPress={() => router.push(`/payslip/${item.id}`)} style={styles.row} accessibilityRole="button">
            <View style={styles.month}>
              <Text style={{ fontWeight: '800', color: colors.brand }}>{run ? MONTHS[run.month - 1].slice(0, 3) : '—'}</Text>
              <Text variant="muted" style={{ fontSize: 11 }}>{run?.year}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text variant="body" style={{ fontWeight: '700' }}>{money(item.net_pay, item.currency_code)}</Text>
              <Text variant="caption">Net pay{Number(item.lop_days) > 0 ? ` · ${Number(item.lop_days)} LOP day${Number(item.lop_days) === 1 ? '' : 's'}` : ''}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>
        )
      }}
      ListHeaderComponent={header}
      ListEmptyComponent={isLoading ? <ListSkeleton /> : latest ? undefined : (
        <Card><Empty icon="wallet-outline" title="No payslips yet" text="Your payslips appear here once payroll publishes them." /></Card>
      )}
      ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
      contentContainerStyle={{ padding: space.lg, paddingBottom: 32 }}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} colors={[colors.brand]} />}
    />
  )
}

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.navy, borderRadius: radius.lg, padding: space.xl },
  heroLabel: { color: 'rgba(255,255,255,0.7)', fontSize: font.sm, fontWeight: '600' },
  heroValue: { color: '#fff', fontSize: 34, fontWeight: '800', marginTop: 4, letterSpacing: -0.5 },
  heroSmall: { color: 'rgba(255,255,255,0.6)', fontSize: font.xs },
  heroSmallValue: { color: '#fff', fontSize: font.base, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.surface, borderRadius: radius.md, padding: space.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  month: { width: 52, height: 52, borderRadius: radius.sm, backgroundColor: colors.brandSoft, alignItems: 'center', justifyContent: 'center' },
})
