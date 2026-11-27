import type { Payslip, PayslipBreakdown, PayslipLine } from '@/api/types'
import { days } from './format'

export interface PayslipView {
  earnings: PayslipLine[]
  deductions: PayslipLine[]
  gross: number
  totalDeductions: number
  net: number
  lop: number
  lopDays: number
  attendance: { label: string; value: string }[]
}

/**
 * Loss of pay on a v2 breakdown: what absences took off the salary. Payslips store each earning as
 * earned; for display they show the full rate with LOP as a deduction, so gross and deductions both
 * include it and net pay is unchanged. (Same rule as the web app's lib/payslip.js.)
 */
export function lopAmount(b: PayslipBreakdown | null | undefined): number {
  const x = b ?? {}
  if ((x.version ?? 1) < 2) return 0 // v1 already lists LOP among its deductions
  if (x.totals?.lop !== undefined && x.totals?.lop !== null) return Number(x.totals.lop) || 0
  const sum = (x.earnings ?? []).reduce((acc, e) => (
    e.kind === 'structure' && e.prorated && e.monthly !== null && e.monthly !== undefined
      ? acc + Math.max(0, Number(e.monthly) - Number(e.earned ?? 0)) : acc
  ), 0)
  return Math.round(sum * 100) / 100
}

const STATUTORY_NAMES: Record<string, string> = { PF: 'Provident Fund', ESI: 'ESI', TAX: 'Income Tax (TDS)' }

/** A payslip's lines for either breakdown version (v1 older payslips, v2 current engine), as the web shows them. */
export function payslipView(p: Payslip): PayslipView {
  const b = p.breakdown_json ?? {}
  const v2 = (b.version ?? 1) >= 2
  const lop = lopAmount(b)
  const lopDays = Number(b.attendance?.lop_days ?? p.lop_days ?? 0)

  const earnings: PayslipLine[] = v2
    ? (b.earnings ?? []).map((e) => ({
        name: e.name, note: e.note,
        amount: e.kind === 'structure' && e.prorated && e.monthly !== null && e.monthly !== undefined ? e.monthly : (e.earned ?? 0),
      }))
    : [
        ...(b.earnings ?? []).map((e) => ({ name: e.name, amount: e.amount ?? 0, note: e.note })),
        ...(Number(b.ot_pay) > 0 ? [{ name: 'Overtime', amount: Number(b.ot_pay) }] : []),
      ]

  const deductions: PayslipLine[] = v2
    ? [
        ...(lop > 0 ? [{ name: lopDays > 0 ? `Loss of pay (${days(lopDays)})` : 'Loss of pay (unpaid days)', amount: lop }] : []),
        ...(b.deductions ?? []).map((d) => ({ name: d.name, amount: d.amount ?? 0, note: d.note })),
      ]
    : [
        ...(b.deductions ?? []).map((d) => ({ name: d.name, amount: d.amount ?? 0, note: d.note })),
        ...(b.statutory_deductions ?? []).map((s) => ({ name: STATUTORY_NAMES[s.rule_type] ?? s.rule_type, amount: s.amount })),
        ...(Number(b.lop?.amount) > 0 ? [{ name: `Loss of pay (${b.lop?.days} days)`, amount: Number(b.lop?.amount) }] : []),
      ]

  const att = b.attendance
  const attendance = [
    ['Pay days', att?.basis_days ?? p.days_in_period],
    ['Payable', att?.payable_days ?? p.payable_days],
    ['LOP', att?.lop_days ?? p.lop_days],
  ].filter(([, v]) => v !== undefined && v !== null)
    .map(([label, v]) => ({ label: String(label), value: String(Number(v)) }))

  return {
    earnings,
    deductions,
    gross: Number(p.gross_pay) + lop,
    totalDeductions: Number(p.total_deductions) + lop,
    net: Number(p.net_pay),
    lop,
    lopDays,
    attendance,
  }
}
