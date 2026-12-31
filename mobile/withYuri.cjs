const { withAndroidManifest, withMainApplication, withAppBuildGradle } = require('expo/config-plugins')

module.exports = function withYuri(config) {
  config = withAndroidManifest(config, (mod) => {
    const m = mod.modResults.manifest
    const app = m.application[0]
    app.service ??= []
    if (!app.service.some((s) => s.$['android:name'] === '.BetaJob'))
      app.service.push({ $: { 'android:name': '.BetaJob', 'android:permission': 'android.permission.BIND_JOB_SERVICE', 'android:exported': 'true' } })
    app.receiver ??= []
    if (!app.receiver.some((s) => s.$['android:name'] === '.BetaResult'))
      app.receiver.push({ $: { 'android:name': '.BetaResult', 'android:exported': 'false' } })
    if (!app.service.some((s) => s.$['android:name'] === '.YuriService'))
      app.service.push({
        $: {
          'android:name': '.YuriService',
          'android:exported': 'false',
          'android:stopWithTask': 'true',
          'android:foregroundServiceType': 'microphone',
        },
      })
    if (!app.service.some((s) => s.$['android:name'] === '.YuriControls'))
      app.service.push({
        $: {
          'android:name': '.YuriControls',
          'android:label': 'Yuri app controls',
          'android:permission': 'android.permission.BIND_ACCESSIBILITY_SERVICE',
          'android:exported': 'true',
        },
        'intent-filter': [
          { action: [{ $: { 'android:name': 'android.accessibilityservice.AccessibilityService' } }] },
        ],
        'meta-data': [
          {
            $: {
              'android:name': 'android.accessibilityservice',
              'android:resource': '@xml/x1_app_controls',
            },
          },
        ],
      })
    m.queries ??= []
    m.queries.push({
      intent: [
        {
          action: [{ $: { 'android:name': 'android.intent.action.MAIN' } }],
          category: [{ $: { 'android:name': 'android.intent.category.LAUNCHER' } }],
        },
      ],
    })
    return mod
  })
  config = withMainApplication(config, (mod) => {
    const marker = 'PackageList(this).packages.apply {'
    if (!mod.modResults.contents.includes(marker)) throw Error('Missing Android package list')
    if (!mod.modResults.contents.includes('add(YuriPackage())'))
      mod.modResults.contents = mod.modResults.contents.replace(
        marker,
        marker + '\n          add(YuriPackage())',
      )
    return mod
  })
  return withAppBuildGradle(config, (mod) => {
    if (!mod.modResults.contents.includes('x1-yuri-native'))
      mod.modResults.contents += `
// x1-yuri-native
android.sourceSets.main.java.srcDir(rootProject.file("../native"))
android.sourceSets.main.res.srcDir(rootProject.file("../native-res"))
dependencies { implementation("com.tom-roush:pdfbox-android:2.0.27.0") }
`
    return mod
  })
}
