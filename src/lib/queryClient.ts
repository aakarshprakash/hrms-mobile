import { QueryClient, focusManager, onlineManager } from '@tanstack/react-query'
import { AppState, Platform } from 'react-native'
import * as Network from 'expo-network'
import { isAxiosError } from 'axios'

/**
 * Server state lives in TanStack Query: cached per screen, refreshed when the
 * app returns to the foreground or the connection comes back. Client errors
 * (4xx) are not retried; flaky-network errors are, twice.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 10 * 60_000,
      retry: (count, error) => {
        const status = isAxiosError(error) ? error.response?.status : undefined
        if (status && status >= 400 && status < 500) return false
        return count < 2
      },
    },
    // Actions always run: offline they fail at once with "No connection" (or, for a punch, are saved
    // on the phone) instead of waiting silently, spinner on, until the network comes back.
    mutations: { retry: false, networkMode: 'always' },
  },
})

onlineManager.setEventListener((setOnline) => {
  const sub = Network.addNetworkStateListener((state) => setOnline(!!state.isConnected))
  return () => sub.remove()
})

AppState.addEventListener('change', (status) => {
  if (Platform.OS !== 'web') focusManager.setFocused(status === 'active')
})
