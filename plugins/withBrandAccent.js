const { withAndroidStyles, AndroidConfig } = require('expo/config-plugins')

/**
 * Native dialogs (sign-out / approve confirmations) and the date and time pickers take their button
 * colour from the theme's accent, which defaults to Android teal. Setting it to the PeopleNex blue
 * keeps them on-brand.
 */
module.exports = function withBrandAccent(config) {
  return withAndroidStyles(config, (cfg) => {
    const parent = AndroidConfig.Styles.getAppThemeGroup()
    for (const name of ['colorAccent', 'android:colorAccent']) {
      cfg.modResults = AndroidConfig.Styles.assignStylesValue(cfg.modResults, { add: true, parent, name, value: '#2563eb' })
    }
    return cfg
  })
}
