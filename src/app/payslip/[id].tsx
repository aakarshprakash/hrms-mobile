import { useState } from 'react'
import { Platform, StyleSheet, View } from 'react-native'
import { Stack, useLocalSearchParams } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { File, Paths } from 'expo-file-system'
import * as Sharing from 'expo-sharing'
import { payslips, queryKeys } from '@/api/endpoints'
import { API_URL, APP_VERSION, errorMessage } from '@/api/client'
import type { PayslipLine } from '@/api/types'
import { useAuth } from '@/store/auth'
import { Banner, Button, Card, Divider, ListSkeleton, Row, Screen, Text } from '@/components/ui'
import { colors, font, radius, space } from '@/theme'
import { MONTHS, money } from '@/lib/format'
import { payslipView } from '@/lib/payslip'

function Lines({ title, lines, total, label, currency, tone }: {
  title: string; lines: PayslipLine[]; total: number; label: string; currency: string; tone: 'success' | 'danger' | 'neutral'
}) {
  return (
    <Card padded={false}>
      <Row style={styles.head}>
        <View style={[styles.dot, { backgroundColor: tone === 'success' ? colors.success : tone === 'danger' ? colors.danger : colors.textMuted }]} />
        <Text variant="subheading">{title}</Text>
      </Row>
      {lines.length === 0 && <Text variant="muted" style={{ paddingHorizontal: space.lg, paddingBottom: space.md }}>None</Text>}
      {lines.map((l, i) => (
        <View key={`${l.name}-${i}`} style={styles.line}>
          <View style={{ flex: 1 }}>
            <Text variant="body" style={{ color: colors.textSecondary }}>{l.name}</Text>
            {!!l.note && <Text variant="muted" style={{ fontSize: font.xs }}>{l.note}</Text>}
          </View>
          <Text variant="body" style={{ fontWeight: '600', fontVariant: ['tabular-nums'] }}>{money(l.amount, currency)}</Text>
        </View>
      ))}
      <Divider />
      <Row style={[styles.line, { paddingVertical: space.md, backgroundColor: '#f8fafc', borderBottomLeftRadius: radius.lg, borderBottomRightRadius: radius.lg }]}>
        <Text variant="body" style={{ flex: 1, fontWeight: '700' }}>{label}</Text>
        <Text variant="body" style={{ fontWeight: '800', fontVariant: ['tabular-nums'] }}>{money(total, currency)}</Text>
      </Row>
    </Card>
  )
}

/**
 * One payslip, with the same lines as the web app (both breakdown versions). Loss of pay
 * is shown as a deduction against the full monthly rate, so gross and deductions both
 * include it and net pay is unchanged.
 */
export default function PayslipScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const token = useAuth((s) => s.token)
  const [downloading, setDownloading] = useState(false)
  const [downloadError, setDownloadError] = useState<string | null>(null)
  const { data: p, isLoading, error } = useQuery({ queryKey: queryKeys.payslip(Number(id)), queryFn: () => payslips.get(Number(id)) })

  const run = p?.payroll_run ?? p?.payrollRun
  const title = run ? `${MONTHS[run.month - 1]} ${run.year}` : 'Payslip'
  const currency = p?.currency_code ?? 'INR'
  const view = p ? payslipView(p) : null

  const download = async () => {
    if (!p) return
    setDownloading(true)
    setDownloadError(null)
    try {
      const target = new File(Paths.cache, `Payslip-${run?.year ?? ''}-${String(run?.month ?? '').padStart(2, '0')}-${p.id}.pdf`)
      const file = await File.downloadFileAsync(`${API_URL}${payslips.pdfUrl(p.id)}`, target, {
        idempotent: true,
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/pdf', 'X-Client': `mobile-${Platform.OS}`, 'X-App-Version': APP_VERSION },
      })
      await Sharing.shareAsync(file.uri, { mimeType: 'application/pdf', dialogTitle: `Payslip ${title}`, UTI: 'com.adobe.pdf' })
    } catch (e) {
      setDownloadError(errorMessage(e, 'The payslip PDF could not be downloaded.'))
    } finally {
      setDownloading(false)
    }
  }

  return (
    <Screen edges={[]}>
      <Stack.Screen options={{ title }} />
      {isLoading ? <ListSkeleton rows={3} height={120} /> : error || !p || !view ? <Banner text={errorMessage(error)} /> : (
        <>
          <View style={styles.hero}>
            <Text style={styles.heroLabel}>Net pay · {title}</Text>
            <Text style={styles.heroValue}>{money(view.net, currency)}</Text>
          </View>
          {view.attendance.length > 0 && (
            <Row gap={space.sm}>
              {view.attendance.map((a) => (
                <View key={a.label} style={styles.chip}>
                  <Text variant="muted" style={{ fontSize: 11, textTransform: 'uppercase', fontWeight: '700' }}>{a.label}</Text>
                  <Text style={{ fontSize: font.lg, fontWeight: '800', color: a.label === 'LOP' && Number(a.value) > 0 ? colors.danger : colors.text }}>{a.value}</Text>
                </View>
              ))}
            </Row>
          )}
          <Lines title="Earnings" lines={view.earnings} total={view.gross} label="Gross earnings" currency={currency} tone="success" />
          <Lines title="Deductions" lines={view.deductions} total={view.totalDeductions} label="Total deductions" currency={currency} tone="danger" />
          {view.employer.length > 0 && view.employerCost !== null && (
            <Lines title="Employer contributions" lines={view.employer} total={view.employerCost} label="Cost to company" currency={currency} tone="neutral" />
          )}
          {!!view.tdsNote && <Text variant="muted" style={{ fontSize: font.xs, lineHeight: 17 }}>{view.tdsNote}</Text>}
          {downloadError && <Banner text={downloadError} />}
          <Button title="Download PDF" icon="download-outline" size="lg" loading={downloading} onPress={download} />
          <Text variant="muted" style={{ textAlign: 'center', fontSize: font.xs }}>Opens the share sheet — save to Files or send it on.</Text>
        </>
      )}
    </Screen>
  )
}

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.navy, borderRadius: radius.lg, padding: space.xl, gap: 4 },
  heroLabel: { color: 'rgba(255,255,255,0.7)', fontSize: font.sm, fontWeight: '600' },
  heroValue: { color: '#fff', fontSize: 36, fontWeight: '800', letterSpacing: -0.5 },
  chip: { flex: 1, backgroundColor: colors.surface, borderRadius: radius.md, paddingVertical: space.sm, alignItems: 'center', borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  head: { paddingHorizontal: space.lg, paddingTop: space.lg, paddingBottom: space.sm },
  dot: { width: 8, height: 8, borderRadius: 4 },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: 9 },
})
