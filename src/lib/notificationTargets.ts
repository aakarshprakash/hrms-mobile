import type { Session } from '@/api/types'

export interface TargetContext { approver: boolean; teamViewer: boolean; payroll: boolean; employee: boolean; payrollManager: boolean }

/** Who the signed-in person is, for routing notifications (same rules as the tabs and screens). */
export function targetContext(session: Session | null): TargetContext {
  const p = session?.user.permissions ?? []
  return {
    approver: p.includes('leaves.approve'),
    teamViewer: p.includes('attendance.view') || p.includes('attendance.manage'),
    payroll: session?.features?.includes('payroll') ?? false,
    employee: !!session?.user.employee_id,
    payrollManager: p.includes('payroll.manage') || !!session?.user.is_tenant_admin,
  }
}

/** Where tapping a notification (in the list or a push) goes in the app; null = nowhere to go. */
export function targetFor(event: string, o: TargetContext): string | null {
  if (event.includes('coverage') || event.includes('daily_summary')) return o.teamViewer ? '/team' : null
  if (event === 'advance.submitted') return o.payrollManager ? '/approvals' : null
  if (event.startsWith('advance.')) return o.employee ? '/advances' : null
  if (event.endsWith('.submitted') || event === 'shift_swap.requested') return o.approver ? '/approvals' : null
  if (event.startsWith('leave.')) return o.employee ? '/leave' : null
  if (event.startsWith('regularization.') || event.startsWith('overtime.')) return o.employee ? '/attendance' : null
  if (event.startsWith('payslip.')) return o.employee && o.payroll ? (o.teamViewer ? '/payslips' : '/pay') : null
  if (event.startsWith('announce')) return '/announcements'
  return null
}
