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
  attendance?: { basis_days?: number; payable_days?: number; lop_days?: number }
  totals?: { gross?: number; deductions?: number; net?: number; lop?: number }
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
