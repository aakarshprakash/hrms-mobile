import { Image, Linking, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useQuery } from '@tanstack/react-query'
import { Ionicons } from '@expo/vector-icons'
import { mobile } from '@/api/endpoints'
import { useAuth } from '@/store/auth'
import { queryClient } from '@/lib/queryClient'
import { Button, Text } from '@/components/ui'
import { colors, font, space } from '@/theme'

const COPY = {
  MOBILE_DISABLED: { icon: 'cloud-offline-outline', title: 'The app is unavailable' },
  APP_UPDATE_REQUIRED: { icon: 'arrow-up-circle-outline', title: 'Update required' },
  MOBILE_NOT_IN_PLAN: { icon: 'lock-closed-outline', title: 'Not available for your organisation' },
  OFFLINE: { icon: 'wifi-outline', title: 'No connection' },
} as const

/** Shown when the server closes the app (switched off, plan without the app, old version) or the saved login can't be checked offline. */
export default function BlockedScreen() {
  const blocked = useAuth((s) => s.blocked)
  const setBlocked = useAuth((s) => s.setBlocked)
  const signOut = useAuth((s) => s.signOut)
  const token = useAuth((s) => s.token)
  const session = useAuth((s) => s.session)
  const boot = useAuth((s) => s.boot)
  const { data: config } = useQuery({ queryKey: ['mobile-config'], queryFn: mobile.config })

  if (!blocked) return null
  const copy = COPY[blocked.code]
  const updateUrl = config?.android_url

  // Re-check: forget the cached "closed" answer, and if the app was closed before the saved
  // login could be verified, verify it again instead of sending the person back to sign in.
  const retry = () => {
    queryClient.removeQueries({ queryKey: ['mobile-config'] })
    setBlocked(null)
    if (token && !session) void boot()
    else void queryClient.invalidateQueries()
  }

  return (
    <SafeAreaView style={styles.root}>
      <Image source={require('../../assets/logo.png')} style={styles.logo} resizeMode="contain" />
      <View style={styles.body}>
        <View style={styles.icon}><Ionicons name={copy.icon} size={40} color={colors.brand} /></View>
        <Text variant="heading" style={{ textAlign: 'center' }}>{copy.title}</Text>
        <Text variant="caption" style={{ textAlign: 'center', fontSize: font.base, lineHeight: 22 }}>{blocked.message}</Text>
      </View>
      <View style={{ gap: space.md, alignSelf: 'stretch' }}>
        {blocked.code === 'APP_UPDATE_REQUIRED' && updateUrl && (
          <Button title="Update the app" icon="download-outline" size="lg" onPress={() => Linking.openURL(updateUrl)} />
        )}
        <Button title="Try again" variant="secondary" icon="refresh" onPress={retry} />
        {!!token && (
          <Button title="Sign out" variant="ghost" onPress={() => { setBlocked(null); void signOut() }} />
        )}
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'space-between', padding: space.xl },
  logo: { width: 180, height: 54, marginTop: space.xl },
  body: { alignItems: 'center', gap: space.md, paddingHorizontal: space.md },
  icon: { width: 84, height: 84, borderRadius: 42, backgroundColor: colors.brandSoft, alignItems: 'center', justifyContent: 'center', marginBottom: space.sm },
})
