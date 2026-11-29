import { File, Paths } from 'expo-file-system'
import { attendance } from '@/api/endpoints'
import { errorMessage } from '@/api/client'

/**
 * Punches taken without a connection (a workshop or basement with no signal). The punch keeps
 * the moment it was taken and the location; it is sent as soon as the phone is back online,
 * and the server records it at that moment (marked "sent later"). The server accepts a queued
 * punch for up to 24 hours and still checks the geo-fence against the saved location.
 */

export interface QueuedPunch {
  kind: 'in' | 'out'
  latitude: number
  longitude: number
  captured_at: string
  employee_id: number
}

const file = () => new File(Paths.document, 'pending-punches.json')
let flushing: Promise<FlushResult> | null = null

export async function pendingPunches(employeeId?: number): Promise<QueuedPunch[]> {
  try {
    const f = file()
    if (!f.exists) return []
    const all = JSON.parse(await f.text()) as QueuedPunch[]
    return employeeId ? all.filter((p) => p.employee_id === employeeId) : all
  } catch {
    return []
  }
}

async function save(list: QueuedPunch[]) {
  const f = file()
  if (!list.length) {
    if (f.exists) f.delete()
    return
  }
  await f.write(JSON.stringify(list))
}

export async function queuePunch(p: QueuedPunch): Promise<void> {
  const list = await pendingPunches()
  // One pending punch per direction per person: a second tap replaces nothing.
  if (!list.some((q) => q.employee_id === p.employee_id && q.kind === p.kind)) list.push(p)
  await save(list)
}

export interface FlushResult { sent: number; failed: { punch: QueuedPunch; reason: string }[] }

/**
 * Send what's waiting, oldest first. A punch the server refuses (too old, outside the fence,
 * already punched) is dropped and reported; one that fails for lack of connection stays queued.
 */
export function flushPunches(): Promise<FlushResult> {
  flushing ??= (async () => {
    const result: FlushResult = { sent: 0, failed: [] }
    const list = (await pendingPunches()).sort((a, b) => a.captured_at.localeCompare(b.captured_at))
    const keep: QueuedPunch[] = []
    for (const p of list) {
      try {
        const body = { latitude: p.latitude, longitude: p.longitude, captured_at: p.captured_at }
        await (p.kind === 'in' ? attendance.checkIn(body) : attendance.checkOut(body))
        result.sent++
      } catch (e) {
        const offline = !(e as { response?: unknown })?.response
        if (offline) keep.push(p)
        else result.failed.push({ punch: p, reason: errorMessage(e) })
      }
    }
    await save(keep)
    return result
  })().finally(() => { flushing = null })
  return flushing
}
