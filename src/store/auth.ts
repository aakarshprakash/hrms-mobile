import { create } from 'zustand'
import * as SecureStore from 'expo-secure-store'
import { configureClient, type BlockingCode } from '@/api/client'
import { auth } from '@/api/endpoints'
import type { Session } from '@/api/types'
import { queryClient } from '@/lib/queryClient'

const TOKEN_KEY = 'peoplenex.token'

type Status = 'booting' | 'signedOut' | 'signedIn'

interface AuthState {
  status: Status
  token: string | null
  session: Session | null
  blocked: { code: BlockingCode; message: string } | null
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
    } catch {
      // A 401 already signed us out through the client hook; any other failure (offline, or the app
      // being switched off) keeps the token so "Try again" / the next launch can re-check it.
      set({ status: 'signedOut' })
    }
  },

  signIn: async (email, password) => {
    const result = await auth.login(email.trim().toLowerCase(), password)
    await SecureStore.setItemAsync(TOKEN_KEY, result.token)
    set({ token: result.token, session: result, status: 'signedIn', blocked: null, notice: null })
  },

  signOut: async (notice) => {
    const hadToken = !!get().token
    if (hadToken) auth.logout().catch(() => {})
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
