const { withAppBuildGradle } = require('expo/config-plugins')

/**
 * Windows builds fail when CMake object paths pass 260 characters (codegen
 * sources of react-native-safe-area-context / screens nest very deep). With
 * CMAKE_OBJECT_PATH_MAX set, CMake hashes over-long object paths instead,
 * so the APK builds on Windows without enabling long paths system-wide.
 * React Native's Gradle plugin adds its own CMake arguments after these.
 */
module.exports = function withShortNativePaths(config) {
  return withAppBuildGradle(config, (cfg) => {
    const marker = '-DCMAKE_OBJECT_PATH_MAX'
    if (!cfg.modResults.contents.includes(marker)) {
      cfg.modResults.contents = cfg.modResults.contents.replace(
        /defaultConfig\s*\{/,
        (m) => `${m}\n        externalNativeBuild {\n            cmake {\n                arguments "${marker}=240"\n            }\n        }`,
      )
    }
    return cfg
  })
}
