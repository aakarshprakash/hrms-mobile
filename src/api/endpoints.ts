import { api } from './client'
import type {
  Announcement, AppNotification, Approval, Attendance, Holiday, Leave, LeaveBalance, LeaveQuote, LeaveType,
  AdvanceList, AdvanceRequest, CoverageForecast, CoverageToday, LeaveImpact, MobileConfig, Paginated, Payslip, Session, TeamDay,
} from './types'

const data = <T>(p: Promise<{ data: { data: T } }>) => p.then((r) => r.data.data)

/** Typed calls for every screen. Pages read through TanStack Query with the keys in `queryKeys`. */
export const auth = {
  login: (email: string, password: string) =>
    data<Session & { token: string }>(api.post('/auth/login', { email, password, device_name: 'PeopleNex Android' })),
  me: () => data<Session>(api.get('/auth/me')),
  logout: () => api.post('/auth/logout'),
  forgotPassword: (email: string) => api.post<{ message: string }>('/auth/forgot-password', { email }).then((r) => r.data),
  changePassword: (body: { current_password: string; password: string; password_confirmation: string }) =>
    api.post<{ message: string }>('/auth/change-password', body).then((r) => r.data),
}

export const mobile = {
  /** Older servers don't have the endpoint: treat that as "open". */
  config: () => api.get<{ data: MobileConfig }>('/public/mobile-config').then((r) => r.data.data).catch((e) => {
    if (e?.response?.status === 404) return null
    throw e
  }),
}

export const attendance = {
  list: (params: { employee_id: number; month?: number; year?: number; date?: string; per_page?: number }) =>
    api.get<Paginated<Attendance>>('/attendance', { params }).then((r) => r.data),
  /** `captured_at` only for a punch that was queued offline (the server accepts up to 24 hours late). */
  checkIn: (body: { latitude?: number; longitude?: number; captured_at?: string }) =>
    api.post<{ message: string }>('/attendance/check-in', { ...body, source: 'mobile' }).then((r) => r.data),
  checkOut: (body: { latitude?: number; longitude?: number; captured_at?: string }) =>
    api.post<{ message: string }>('/attendance/check-out', { ...body, source: 'mobile' }).then((r) => r.data),
  regularize: (body: { date: string; reason: string; requested_check_in?: string; requested_check_out?: string }) =>
    api.post<{ message: string }>('/attendance/regularizations', body).then((r) => r.data),
}

export const leave = {
  types: () => data<LeaveType[]>(api.get('/leave-types')),
  balances: (employeeId: number, year: number) => data<LeaveBalance[]>(api.get('/leave-balances', { params: { employee_id: employeeId, year } })),
  mine: (page = 1) => api.get<Paginated<Leave>>('/leaves', { params: { mine: 1, page, per_page: 25 } }).then((r) => r.data),
  quote: (params: { leave_type_id: number; start_date: string; end_date: string; half_day_session?: string | null }) =>
    data<LeaveQuote>(api.get('/leaves/quote', { params })),
  apply: (body: { leave_type_id: number; start_date: string; end_date: string; half_day_session?: string | null; reason?: string }) =>
    api.post<{ message: string }>('/leaves', body).then((r) => r.data),
  cancel: (id: number) => api.post<{ message: string }>(`/leaves/${id}/cancel`).then((r) => r.data),
}

export const approvals = {
  /** `total`: waiting on my step; `all`: everything I may decide, including stepping in for another approver. */
  count: () => data<{ total: number; all?: number; leave: number; regularization: number; overtime: number }>(api.get('/approvals/count')),
  list: () => data<{ leave: Approval[]; regularization: Approval[]; overtime: Approval[] }>(api.get('/approvals')),
  decide: (item: Approval, decision: 'approve' | 'reject', comments?: string) => {
    const base = item.module === 'leave' ? 'leaves' : item.module === 'regularization' ? 'attendance/regularizations' : 'overtime-requests'
    return api.post<{ message: string }>(`/${base}/${item.id}/${decision}`, { comments }).then((r) => r.data)
  },
}

export const team = {
  /** The day for the people I may see; `summary` skips the per-person list (home card). */
  today: (params: { date?: string; branchId?: number | null; summary?: boolean }) =>
    data<TeamDay>(api.get('/team/today', {
      params: { date: params.date, branch_id: params.branchId ?? undefined, summary: params.summary ? 1 : undefined },
    })),
}

/** Minimum staffing per team (rules are set up on the web: Attendance → Team coverage). */
export const coverage = {
  today: (branchId?: number | null) => data<CoverageToday>(api.get('/coverage/today', { params: { branch_id: branchId ?? undefined } })),
  forecast: (branchId?: number | null, days = 14) =>
    data<CoverageForecast>(api.get('/coverage/forecast', { params: { branch_id: branchId ?? undefined, days } })),
  /** Days on which approving this leave leaves a team below its minimum. */
  leaveImpact: (leaveId: number) => data<LeaveImpact[]>(api.get(`/leaves/${leaveId}/coverage`)),
}

/** Salary advance requests: employees ask; payroll managers approve (recovered from salary) or reject. */
export const advances = {
  list: (params: { status?: 'pending' | 'all'; mine?: boolean } = {}) =>
    api.get<AdvanceList>('/salary-advances', { params: { status: params.status, mine: params.mine ? 1 : undefined } }).then((r) => r.data),
  request: (body: { amount: number; recover_months: number; reason?: string }) =>
    api.post<{ data: AdvanceRequest; message: string }>('/salary-advances', body).then((r) => r.data),
  cancel: (id: number) => api.post<{ message: string }>(`/salary-advances/${id}/cancel`).then((r) => r.data),
  approve: (id: number, body: { amount?: number; recover_months?: number; note?: string }) =>
    api.post<{ message: string }>(`/salary-advances/${id}/approve`, body).then((r) => r.data),
  reject: (id: number, note?: string) => api.post<{ message: string }>(`/salary-advances/${id}/reject`, { note }).then((r) => r.data),
}

/** My PIN for the shop punch device. */
export const punchPin = {
  get: () => data<{ set: boolean; employee_code: string }>(api.get('/me/kiosk-pin')),
  set: (pin: string) => api.put<{ message: string }>('/me/kiosk-pin', { pin, pin_confirmation: pin }).then((r) => r.data),
}

export const payslips = {
  list: () => api.get<Paginated<Payslip>>('/payslips', { params: { mine: 1, per_page: 36 } }).then((r) => r.data),
  get: (id: number) => data<Payslip>(api.get(`/payslips/${id}`)),
  pdfUrl: (id: number) => `/payslips/${id}/pdf`,
}

export const notifications = {
  list: () => api.get<Paginated<AppNotification>>('/notifications', { params: { per_page: 40 } }).then((r) => r.data),
  unread: () => data<{ unread: number }>(api.get('/notifications/unread-count')).then((d) => d.unread ?? 0),
  readAll: () => api.post('/notifications/read-all'),
  read: (id: string) => api.post(`/notifications/${id}/read`),
}

export const announcements = {
  feed: () => api.get<{ data: Announcement[]; unread: number; pending_ack: number }>('/announcements').then((r) => r.data),
  read: (id: number) => api.post(`/announcements/${id}/read`),
  acknowledge: (id: number) => api.post(`/announcements/${id}/acknowledge`),
}

export const holidays = {
  year: (year: number) => data<Holiday[]>(api.get('/holidays', { params: { year, per_page: 100 } })),
}

export const queryKeys = {
  me: ['me'] as const,
  today: (employeeId: number, date: string) => ['attendance', 'today', employeeId, date] as const,
  month: (employeeId: number, year: number, month: number) => ['attendance', 'month', employeeId, year, month] as const,
  leaveTypes: ['leave-types'] as const,
  balances: (employeeId: number, year: number) => ['leave-balances', employeeId, year] as const,
  myLeaves: ['leaves', 'mine'] as const,
  approvals: ['approvals'] as const,
  approvalsCount: ['approvals', 'count'] as const,
  payslips: ['payslips'] as const,
  payslip: (id: number) => ['payslips', id] as const,
  notifications: ['notifications'] as const,
  unread: ['notifications', 'unread'] as const,
  announcements: ['announcements'] as const,
  holidays: (year: number) => ['holidays', year] as const,
  team: (date: string, branchId: number | null) => ['team', 'day', date, branchId] as const,
  teamSummary: ['team', 'summary'] as const,
  coverageToday: (branchId: number | null) => ['team', 'coverage', 'today', branchId] as const,
  coverageForecast: (branchId: number | null) => ['team', 'coverage', 'forecast', branchId] as const,
  leaveImpact: (leaveId: number) => ['team', 'coverage', 'leave', leaveId] as const,
  myAdvances: ['advances', 'mine'] as const,
  pendingAdvances: ['advances', 'pending'] as const,
  punchPin: ['punch-pin'] as const,
}
