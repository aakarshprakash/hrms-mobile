import { create } from 'zustand'
import * as SecureStore from 'expo-secure-store'
import { isAxiosError } from 'axios'
import { configureClient, type BlockingCode } from '@/api/client'
import { auth } from '@/api/endpoints'
import type { Session } from '@/api/types'
import { queryClient } from '@/lib/queryClient'
import { unregisterPush } from '@/lib/push'

const TOKEN_KEY = 'peoplenex.token'

type Status = 'booting' | 'signedOut' | 'signedIn'

/** Why the app is showing the "blocked" screen: the server closed it, or the saved login couldn't be checked (offline). */
export type BlockedCode = BlockingCode | 'OFFLINE'

interface AuthState {
  status: Status
  token: string | null
  session: Session | null
  blocked: { code: BlockedCode; message: string } | null
  notice: string | null
  boot: () => Promise<void>
  signIn: (email: string, password: string) => Promise<void>
  signOut: (notice?: string) => Promise<void>
  refresh: () => Promise<void>
  setBlocked: (b: AuthState['blocked']) => void
  clearNotice: () => void
}

/**
 * The session. Only the API token is persisted, in the Android keystore via
 * SecureStore; the profile, permissions and plan modules are re-read from
 * /auth/me at start so a role or plan change applies on the next launch.
 */
export const useAuth = create<AuthState>((set, get) => ({
  status: 'booting',
  token: null,
  session: null,
  blocked: null,
  notice: null,

  boot: async () => {
    set({ status: 'booting' })
    const token = get().token ?? await SecureStore.getItemAsync(TOKEN_KEY).catch(() => null)
    if (!token) {
      set({ status: 'signedOut' })
      return
    }
    set({ token })
    try {
      const session = await auth.me()
      set({ session, status: 'signedIn' })
    } catch (e) {
      // A 401 already signed us out through the client hook, and a blocking 403 already set `blocked`.
      // No answer at all (offline, server down) keeps the token and offers "Try again" instead of the
      // sign-in screen, so a saved login survives starting the app without signal.
      if (isAxiosError(e) && !e.response && get().token) {
        set({ status: 'signedOut', blocked: { code: 'OFFLINE', message: 'We couldn’t reach PeopleNex. Check your internet connection and try again.' } })
      } else {
        set({ status: 'signedOut' })
      }
    }
  },

  signIn: async (email, password) => {
    const result = await auth.login(email.trim().toLowerCase(), password)
    await SecureStore.setItemAsync(TOKEN_KEY, result.token)
    set({ token: result.token, session: result, status: 'signedIn', blocked: null, notice: null })
  },

  signOut: async (notice) => {
    const hadToken = !!get().token
    // Stop pushes to this phone, then end the session on the server (both need the token still
    // set); never hold the person up for more than a few seconds when offline.
    if (hadToken) {
      await Promise.race([
        unregisterPush().then(() => auth.logout()).catch(() => {}),
        new Promise((resolve) => setTimeout(resolve, 3000)),
      ])
    }
    await SecureStore.deleteItemAsync(TOKEN_KEY).catch(() => {})
    queryClient.clear()
    set({ token: null, session: null, status: 'signedOut', notice: notice ?? null })
  },

  refresh: async () => {
    const session = await auth.me()
    set({ session })
  },

  setBlocked: (blocked) => set({ blocked }),
  clearNotice: () => set({ notice: null }),
}))

configureClient({
  token: () => useAuth.getState().token,
  onUnauthorized: (message) => {
    const { token, signOut } = useAuth.getState()
    if (token) {
      // The token is already invalid on the server: forget it locally without calling logout.
      SecureStore.deleteItemAsync(TOKEN_KEY).catch(() => {})
      queryClient.clear()
      useAuth.setState({ token: null, session: null, status: 'signedOut', notice: message ?? 'Your session has ended. Please sign in again.' })
    } else if (message) {
      void signOut(message)
    }
  },
  onBlocked: (code, message) => useAuth.getState().setBlocked({ code, message }),
})

/** Permission check, same names as the web app (any one grants). */
export function useCan() {
  const permissions = useAuth((s) => s.session?.user.permissions)
  return (...perms: string[]) => perms.some((p) => permissions?.includes(p))
}

export function useFeature(feature: string) {
  return useAuth((s) => s.session?.features?.includes(feature) ?? false)
}

export function useEmployeeId() {
  return useAuth((s) => s.session?.user.employee_id ?? null)
}

/** Managers, branch admins, HR and admins: may see the team's day (strength, leave, punch locations). */
export function useTeamViewer() {
  return useAuth((s) => {
    const p = s.session?.user.permissions ?? []
    return p.includes('attendance.view') || p.includes('attendance.manage')
  })
}

const ROLE_LABELS: Record<string, string> = {
  tenant_admin: 'Admin', branch_admin: 'Branch admin', hr: 'HR', manager: 'Manager',
}

/** The most senior built-in role, for the profile badge. */
export function useRoleLabel() {
  return useAuth((s) => {
    const u = s.session?.user
    if (!u) return null
    if (u.is_tenant_admin) return 'Admin'
    const role = ['branch_admin', 'hr', 'manager'].find((r) => u.roles?.includes(r))
    return role ? ROLE_LABELS[role] : null
  })
}
