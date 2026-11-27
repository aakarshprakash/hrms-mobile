import { api } from './client'
import type {
  Announcement, AppNotification, Approval, Attendance, Holiday, Leave, LeaveBalance, LeaveQuote, LeaveType,
  MobileConfig, Paginated, Payslip, Session,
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
  checkIn: (body: { latitude?: number; longitude?: number }) =>
    api.post<{ message: string }>('/attendance/check-in', { ...body, source: 'mobile' }).then((r) => r.data),
  checkOut: (body: { latitude?: number; longitude?: number }) =>
    api.post<{ message: string }>('/attendance/check-out', { ...body, source: 'mobile' }).then((r) => r.data),
  regularize: (body: { date: string; reason: string; requested_check_in?: string; requested_check_out?: string }) =>
    api.post<{ message: string }>('/attendance/regularizations', body).then((r) => r.data),
}

export const leave = {
  types: () => data<LeaveType[]>(api.get('/leave-types')),
  balances: (employeeId: number, year: number) => data<LeaveBalance[]>(api.get('/leave-balances', { params: { employee_id: employeeId, year } })),
  mine: (page = 1) => api.get<Paginated<Leave>>('/leaves', { params: { mine: 1, page, per_page: 20 } }).then((r) => r.data),
  quote: (params: { leave_type_id: number; start_date: string; end_date: string; half_day_session?: string | null }) =>
    data<LeaveQuote>(api.get('/leaves/quote', { params })),
  apply: (body: { leave_type_id: number; start_date: string; end_date: string; half_day_session?: string | null; reason?: string }) =>
    api.post<{ message: string }>('/leaves', body).then((r) => r.data),
  cancel: (id: number) => api.post<{ message: string }>(`/leaves/${id}/cancel`).then((r) => r.data),
}

export const approvals = {
  count: () => data<{ total: number; leave: number; regularization: number; overtime: number }>(api.get('/approvals/count')),
  list: () => data<{ leave: Approval[]; regularization: Approval[]; overtime: Approval[] }>(api.get('/approvals')),
  decide: (item: Approval, decision: 'approve' | 'reject', comments?: string) => {
    const base = item.module === 'leave' ? 'leaves' : item.module === 'regularization' ? 'attendance/regularizations' : 'overtime-requests'
    return api.post<{ message: string }>(`/${base}/${item.id}/${decision}`, { comments }).then((r) => r.data)
  },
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
}
