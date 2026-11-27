import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { Ionicons } from '@expo/vector-icons'
import { payslips, queryKeys } from '@/api/endpoints'
import { errorMessage } from '@/api/client'
import type { Payslip } from '@/api/types'
import { Banner, Card, Empty, Row, Text, ListSkeleton } from '@/components/ui'
import { colors, font, radius, space } from '@/theme'
import { MONTHS, money } from '@/lib/format'
import { payslipView } from '@/lib/payslip'

const runOf = (p: Payslip) => p.payroll_run ?? p.payrollRun

/** My published payslips, newest first; the latest one highlighted. */
export default function PayScreen() {
  const { data, isLoading, error, refetch, isRefetching } = useQuery({ queryKey: queryKeys.payslips, queryFn: () => payslips.list().then((r) => r.data) })
  const [latest, ...rest] = data ?? []

  const header = (
    <View style={{ gap: space.lg, marginBottom: space.md }}>
      <Text variant="title">Pay</Text>
      {error && <Banner text={errorMessage(error)} />}
      {latest && (() => {
        const run = runOf(latest)
        const v = payslipView(latest)
        return (
          <Pressable onPress={() => router.push(`/payslip/${latest.id}`)}>
            <View style={styles.hero}>
              <Text style={styles.heroLabel}>{run ? `${MONTHS[run.month - 1]} ${run.year}` : 'Latest'} · Net pay</Text>
              <Text style={styles.heroValue}>{money(v.net, latest.currency_code)}</Text>
              <Row gap={space.xl} style={{ marginTop: 10 }}>
                <View><Text style={styles.heroSmall}>Gross</Text><Text style={styles.heroSmallValue}>{money(v.gross, latest.currency_code)}</Text></View>
                <View><Text style={styles.heroSmall}>Deductions</Text><Text style={styles.heroSmallValue}>{money(v.totalDeductions, latest.currency_code)}</Text></View>
              </Row>
              <Row gap={4} style={{ marginTop: 14 }}>
                <Text style={{ color: '#fff', fontWeight: '700', fontSize: font.sm }}>View payslip</Text>
                <Ionicons name="arrow-forward" size={15} color="#fff" />
              </Row>
            </View>
          </Pressable>
        )
      })()}
      {rest.length > 0 && <Text variant="subheading">Earlier</Text>}
    </View>
  )

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.canvas }}>
      <FlatList
        data={rest}
        keyExtractor={(p) => String(p.id)}
        renderItem={({ item }) => {
          const run = runOf(item)
          return (
            <Pressable onPress={() => router.push(`/payslip/${item.id}`)} style={styles.row}>
              <View style={styles.month}>
                <Text style={{ fontWeight: '800', color: colors.brand }}>{run ? MONTHS[run.month - 1].slice(0, 3) : '—'}</Text>
                <Text variant="muted" style={{ fontSize: 11 }}>{run?.year}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="body" style={{ fontWeight: '700' }}>{money(item.net_pay, item.currency_code)}</Text>
                <Text variant="caption">Gross {money(payslipView(item).gross, item.currency_code)}</Text>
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
    </SafeAreaView>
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
