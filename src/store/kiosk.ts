import { create } from 'zustand'
import * as SecureStore from 'expo-secure-store'
import axios from 'axios'
import { Platform } from 'react-native'
import { API_URL, APP_VERSION } from '@/api/client'

/**
 * "Use as shop punch device": this phone or tablet stays at the counter and staff punch on it
 * with their employee code and PIN. It is paired once with a code from the admin, holds a
 * device token (in the keystore) that can punch for one branch and nothing else, and never
 * signs anyone in. Its own HTTP client, so it never mixes with a personal login.
 */

const KEY = 'peoplenex.kiosk'

export interface KioskInfo {
  device: { id: number; name: string }
  branch: { id: number; name: string; timezone: string | null }
  company: { name: string | null; logo_url: string | null }
}

export interface KioskPunch { name: string; direction: 'in' | 'out'; at: string; status: string | null; worked_minutes: number | null }

const http = axios.create({
  baseURL: API_URL,
  timeout: 15_000,
  headers: { Accept: 'application/json', 'X-Client': `mobile-${Platform.OS}`, 'X-App-Version': APP_VERSION },
})

interface KioskState {
  ready: boolean
  token: string | null
  info: KioskInfo | null
  load: () => Promise<void>
  pair: (code: string) => Promise<void>
  status: () => Promise<void>
  punch: (employeeCode: string, pin: string) => Promise<{ data: KioskPunch; message: string }>
  stop: () => Promise<void>
}

export const useKiosk = create<KioskState>((set, get) => ({
  ready: false,
  token: null,
  info: null,

  load: async () => {
    const token = await SecureStore.getItemAsync(KEY).catch(() => null)
    set({ token, ready: true })
  },

  pair: async (code) => {
    const r = await http.post<{ data: KioskInfo & { token: string } }>('/kiosk/pair', { code: code.trim() })
    const { token, ...info } = r.data.data
    await SecureStore.setItemAsync(KEY, token)
    set({ token, info })
  },

  status: async () => {
    const r = await http.get<{ data: KioskInfo }>('/kiosk/status', { headers: { Authorization: `Kiosk ${get().token}` } })
    set({ info: r.data.data })
  },

  punch: async (employeeCode, pin) => {
    const r = await http.post<{ data: KioskPunch; message: string }>('/kiosk/punch', { employee_code: employeeCode.trim(), pin },
      { headers: { Authorization: `Kiosk ${get().token}` } })
    return r.data
  },

  stop: async () => {
    await SecureStore.deleteItemAsync(KEY).catch(() => {})
    set({ token: null, info: null })
  },
}))
