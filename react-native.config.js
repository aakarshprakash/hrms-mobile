/**
 * expo-router depends on react-native-gesture-handler only for its JS stack and
 * drawer, which the app doesn't use (it uses the native stack). Leaving it out of
 * the Android build keeps the APK smaller and avoids its codegen paths, which
 * exceed Windows' 260-character limit.
 */
module.exports = {
  dependencies: {
    'react-native-gesture-handler': { platforms: { android: null, ios: null } },
    'react-native-drawer-layout': { platforms: { android: null, ios: null } },
  },
}
