/** Shapes returned by the PeopleNex API (only the fields the app reads). */

export interface Employee {
  id: number
  branch_id: number
  employee_code: string
  first_name: string
  last_name: string | null
  email: string | null
  phone: string | null
  date_of_joining: string | null
  employment_type: string | null
  avatar_url?: string | null
  department?: { id: number; name: string } | null
  designation?: { id: number; title: string } | null
  branch?: { id: number; name: string } | null
}

export interface User {
  id: number
  name: string
  email: string
  phone: string | null
  employee_id: number | null
  branch_id: number | null
  must_change_password?: boolean
  permissions: string[]
  roles: string[]
  is_platform_admin: boolean
  is_tenant_admin: boolean
  employee?: Employee | null
  branch?: { id: number; name: string } | null
}

export interface Company {
  id: number
  name: string
  logo_url: string | null
  timezone: string
  currency_code: string
}

export interface Session {
  user: User
  company: Company | null
  features: string[]
  mobile_app?: boolean
  token?: string
}

export interface Paginated<T> {
  data: T[]
  meta: { current_page: number; last_page: number; total: number; per_page?: number; unread?: number }
}

export type AttendanceStatus =
  | 'present' | 'late' | 'absent' | 'half_day' | 'on_leave' | 'holiday' | 'weekly_off' | 'early_exit' | string

export interface Attendance {
  id: number
  date: string
  check_in: string | null
  check_out: string | null
  status: AttendanceStatus
  late_by_minutes: number | null
  early_by_minutes: number | null
  worked_minutes: number | null
  overtime_minutes: number | null
  is_weekly_off: boolean
  is_holiday: boolean
  holiday_name: string | null
  punch_count: number
  remarks: string | null
}

export interface LeaveType {
  id: number
  branch_id: number
  name: string
  code: string
  paid: boolean
  allow_half_day: boolean
  color: string | null
  is_active: boolean
}

export interface LeaveBalance {
  id: number
  leave_type_id: number
  year: number
  allocated: string
  used: string
  balance: string
  leave_type?: LeaveType
}

export interface Leave {
  id: number
  leave_type_id: number
  start_date: string
  end_date: string
  days: string | number
  half_day_session: 'first_half' | 'second_half' | null
  reason: string | null
  status: 'pending' | 'approved' | 'rejected' | 'cancelled' | string
  created_at: string
  leave_type?: LeaveType
  leaveType?: LeaveType
}

export interface LeaveQuote {
  days: number
  dates: string[]
  balance: { balance: number; pending: number; available: number; after: number } | null
  unlimited: boolean
  paid: boolean
  requires_document: boolean
  errors?: string[]
  warnings?: string[]
  ok?: boolean
}

export interface PayslipRun { id: number; month: number; year: number; status: string }

export interface Payslip {
  id: number
  gross_pay: string
  total_deductions: string
  net_pay: string
  currency_code: string
  payable_days: string | null
  lop_days: string | null
  days_in_period: number | null
  published_at: string | null
  payroll_run?: PayslipRun
  payrollRun?: PayslipRun
  breakdown_json?: PayslipBreakdown | null
}

export interface PayslipLine {
  code?: string
  name: string
  note?: string | null
  amount?: number | string
  monthly?: number | null
  earned?: number
  kind?: string
  prorated?: boolean
}

export interface PayslipBreakdown {
  version?: number
  earnings?: PayslipLine[]
  deductions?: PayslipLine[]
  employer?: PayslipLine[]
  statutory_deductions?: { rule_type: string; amount: number }[]
  ot_pay?: number | string
  lop?: { days?: number; amount?: number | null }
  attendance?: { basis_days?: number; payable_days?: number; lop_days?: number; absent_days?: number; half_days?: number; late_marks?: number }
  totals?: { gross?: number; deductions?: number; net?: number; lop?: number; employer_cost?: number }
  employer_contributions?: PayslipLine[]
  statutory?: { tds?: { mode?: string; regime?: string; taxable_income?: number; annual_tax?: number; tds_to_date?: number; months_remaining?: number } }
}

export interface Approval {
  id: number
  module: 'leave' | 'regularization' | 'overtime'
  designated: boolean
  status: string
  created_at: string
  employee: { id: number; name: string; employee_code: string; designation: string | null; department: string | null } | null
  step: { number: number; of: number; waiting_for: string } | null
  // leave
  start_date?: string
  end_date?: string
  days?: string | number
  reason?: string | null
  leave_type?: { name: string } | null
  balance?: number | null
  // regularization
  date?: string
  requested_check_in?: string | null
  requested_check_out?: string | null
  // overtime
  minutes?: number
  requested_minutes?: number
}

export interface AppNotification {
  id: string
  event: string
  title: string
  body: string
  link: string | null
  read_at: string | null
  created_at: string
}

export interface Announcement {
  id: number
  title: string
  body: string
  category: string | null
  pinned: boolean
  requires_ack: boolean
  published_at: string | null
  author: string | null
  read_at: string | null
  acknowledged_at: string | null
}

export interface Holiday { id: number; name: string; date: string; type?: string | null }

export interface MobileConfig {
  enabled: boolean
  min_version: string | null
  latest_version: string | null
  android_url: string | null
  ios_url: string | null
  message: string | null
}

export type TeamStatus = 'present' | 'late' | 'not_in' | 'on_leave' | 'off'

export interface TeamPunch {
  at: string | null
  direction: 'in' | 'out' | null
  source: string
  latitude: number | null
  longitude: number | null
  site: string | null
  distance_m: number | null
  outside: boolean
  exempt: boolean
  offline: boolean
}

export interface TeamMember {
  id: number
  name: string
  employee_code: string
  designation: string | null
  department: string | null
  branch: string | null
  phone: string | null
  status: TeamStatus
  off_reason: string | null
  leave: { type: string | null; color: string | null; half_day_session: string | null; back_on: string } | null
  check_in: string | null
  check_out: string | null
  late_by_minutes: number | null
  worked_minutes: number | null
  outside: boolean
  punches: TeamPunch[]
}

export interface TeamCounts {
  total: number
  present: number
  on_time: number
  late: number
  not_in: number
  on_leave: number
  off: number
  outside: number
  scheduled: number
}

export interface TeamDay {
  date: string
  today: string
  counts: TeamCounts
  branches: { id: number; name: string }[]
  people: TeamMember[] | null
}

export type CoverageStatus = 'ok' | 'at_risk' | 'short'

/** One team's day against its minimum staffing (a coverage rule, or a department with no minimum). */
export interface CoverageTeam {
  key: string
  name: string
  rule_id: number | null
  branch: string | null
  department: string | null
  designation: string | null
  min_present: number | null
  check_at: string | null
  headcount: number
  scheduled: number
  present: number
  on_leave: number
  pending_leave: number
  not_in: number
  expected: number
  off_day: boolean
  status: CoverageStatus
  people_on_leave: { name: string; code: string; leave: string | null; pending: boolean }[]
  people_not_in: { name: string; code: string }[]
}

export interface CoverageToday {
  date: string
  teams: CoverageTeam[]
  summary: { short: number; at_risk: number; teams: number }
}

export interface CoverageForecastDay {
  status: CoverageStatus
  scheduled: number
  expected: number
  on_leave: number
  pending_leave: number
  off_day: boolean
  people_on_leave: { name: string; code: string; leave: string | null; pending: boolean }[]
}

export interface CoverageForecast {
  dates: string[]
  rules: { rule_id: number; name: string; min_present: number; days: Record<string, CoverageForecastDay> }[]
}

export interface LeaveImpact { rule: string; date: string; expected: number; required: number }

export interface AdvanceRequest {
  id: number
  employee: { id: number; name: string; employee_code: string; designation: string | null } | null
  amount: number
  recover_months: number
  emi: number
  reason: string | null
  status: 'pending' | 'approved' | 'rejected' | 'cancelled'
  decision_note: string | null
  decided_by: string | null
  decided_at: string | null
  created_at: string
}

export interface AdvanceList {
  data: AdvanceRequest[]
  /** The signed-in employee's own position: what's still owed and what comes off next. */
  mine: { outstanding: number; next_deduction: number; next_month: string | null; pending: number } | null
  /** Requests waiting for a payroll manager (0 for everyone else). */
  pending: number
}
