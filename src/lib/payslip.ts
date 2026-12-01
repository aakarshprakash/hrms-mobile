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
  /** Employer PF / ESI etc. (v2), with the cost to company. */
  employer: PayslipLine[]
  employerCost: number | null
  /** One line explaining how TDS was worked out, when income tax applies. */
  tdsNote: string | null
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
    ...(Number(att?.late_marks) > 0 ? [['Late marks', att?.late_marks]] : []),
  ].filter(([, v]) => v !== undefined && v !== null)
    .map(([label, v]) => ({ label: String(label), value: String(Number(v)) }))

  // Cost to company = earned gross + the employer's contributions, so list the gross first and the lines add up.
  const contributions = v2 ? (b.employer_contributions ?? []).filter((e) => Number(e.amount) > 0) : []
  const employer = contributions.length
    ? [{ name: 'Gross earned', amount: Number(p.gross_pay) }, ...contributions.map((e) => ({ name: e.name, amount: e.amount ?? 0, note: e.note }))]
    : []
  const tds = b.statutory?.tds
  const inr = (n?: number) => `₹${Math.round(Number(n ?? 0)).toLocaleString('en-IN')}`
  const tdsNote = tds?.mode === 'income_tax'
    ? `TDS (${tds.regime ?? 'new'} regime): projected taxable income ${inr(tds.taxable_income)}, annual tax ${inr(tds.annual_tax)}, deducted so far ${inr(tds.tds_to_date)}, spread over ${tds.months_remaining ?? 0} remaining month(s).`
    : null

  return {
    earnings,
    deductions,
    gross: Number(p.gross_pay) + lop,
    totalDeductions: Number(p.total_deductions) + lop,
    net: Number(p.net_pay),
    lop,
    lopDays,
    attendance,
    employer,
    employerCost: employer.length && b.totals?.employer_cost !== undefined ? Number(b.totals.employer_cost) : null,
    tdsNote,
  }
}
