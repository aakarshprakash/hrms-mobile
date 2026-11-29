import axios, { AxiosError, isAxiosError } from 'axios'
import Constants from 'expo-constants'
import * as Application from 'expo-application'
import { Platform } from 'react-native'

/** Live API unless a dev build overrides it (EXPO_PUBLIC_API_URL, e.g. http://localhost:8001/api over adb reverse). */
export const API_URL: string = process.env.EXPO_PUBLIC_API_URL
  ?? (Constants.expoConfig?.extra?.apiUrl as string | undefined)
  ?? 'https://api.peoplenex.online/api'
export const APP_VERSION: string = Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? '1.0.0'

/** Codes the API uses to close the app (platform switch, plan, old version). */
export const BLOCKING_CODES = ['MOBILE_DISABLED', 'MOBILE_NOT_IN_PLAN', 'APP_UPDATE_REQUIRED'] as const
export type BlockingCode = (typeof BLOCKING_CODES)[number]

/** Codes after which the session is over (account or organisation switched off). */
const ENDING_CODES = ['ACCOUNT_DISABLED', 'TENANT_SUSPENDED', 'NO_TENANT']

type Hooks = {
  token: () => string | null
  onUnauthorized: (message?: string) => void
  onBlocked: (code: BlockingCode, message: string) => void
}

let hooks: Hooks = { token: () => null, onUnauthorized: () => {}, onBlocked: () => {} }

/** The auth store plugs itself in here, so the client never imports the store (no cycle). */
export function configureClient(h: Hooks) {
  hooks = h
}

/**
 * The one HTTP client. Identifies itself as the mobile app (the server can
 * switch the app off per plan / organisation or require an update) and turns
 * 401 / blocking 403s into store actions, so screens only handle their own errors.
 */
export const api = axios.create({
  baseURL: API_URL,
  timeout: 20_000,
  headers: {
    Accept: 'application/json',
    'X-Client': `mobile-${Platform.OS}`,
    'X-App-Version': APP_VERSION,
  },
})

api.interceptors.request.use((config) => {
  const token = hooks.token()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (r) => r,
  (error: AxiosError<{ message?: string; code?: string }>) => {
    const status = error.response?.status
    const body = error.response?.data
    const isLogin = error.config?.url?.includes('/auth/login')

    if (status === 401 && !isLogin) hooks.onUnauthorized()
    else if (status === 403 && body?.code && (BLOCKING_CODES as readonly string[]).includes(body.code)) {
      hooks.onBlocked(body.code as BlockingCode, body.message ?? 'The app is not available.')
    } else if (status === 403 && body?.code && ENDING_CODES.includes(body.code)) {
      hooks.onUnauthorized(body.message)
    }
    return Promise.reject(error)
  },
)

/** A human sentence for any failed request: the first validation error, the server's message, or the network problem. */
export function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (isAxiosError(error)) {
    if (!error.response) {
      return error.code === 'ECONNABORTED' ? 'The server took too long to answer. Check your connection and try again.'
        : 'No connection to PeopleNex. Check your internet and try again.'
    }
    const data = error.response.data as { message?: string; errors?: Record<string, string[]> } | undefined
    const first = data?.errors ? Object.values(data.errors)[0]?.[0] : undefined
    return first ?? data?.message ?? fallback
  }
  return error instanceof Error ? error.message : fallback
}

export function errorCode(error: unknown): string | undefined {
  return isAxiosError(error) ? (error.response?.data as { code?: string } | undefined)?.code : undefined
}
