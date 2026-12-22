const { withAppBuildGradle, withProjectBuildGradle } = require('expo/config-plugins')

// AGP's 1024-character object paths exceed the Windows Ninja limit in long checkouts.
const withShortAppPaths = config => withAppBuildGradle(config, result => {
  const gradle = result.modResults
  if (!gradle.contents.includes('x1-short-paths')) {
    gradle.contents += `
 // x1-short-paths
 if (System.getProperty("os.name").startsWith("Windows")) {
     android.defaultConfig.externalNativeBuild.cmake.arguments.add("-DCMAKE_OBJECT_PATH_MAX=256")
     android.defaultConfig.externalNativeBuild.cmake.arguments.add("-DCMAKE_PROJECT_INCLUDE=" + rootProject.file("../short-paths.cmake").absolutePath.replace(File.separator, "/"))
 }
`
  }
  return result
})

module.exports = config => withProjectBuildGradle(withShortAppPaths(config), result => {
  const gradle = result.modResults
  if (!gradle.contents.includes('x1-llama-windows')) {
    gradle.contents += `
// x1-llama-windows
if (System.getProperty("os.name").startsWith("Windows")) {
    subprojects { sub ->
        if (sub.name == "llama.rn") {
            sub.plugins.withId("com.android.library") {
                sub.android.externalNativeBuild.cmake.buildStagingDirectory = new File(gradle.gradleUserHomeDir, "x1-" + Integer.toHexString(rootDir.absolutePath.hashCode()))
                sub.android.defaultConfig.externalNativeBuild.cmake.arguments.add("-DCMAKE_OBJECT_PATH_MAX=256")
                sub.android.defaultConfig.externalNativeBuild.cmake.arguments.add("-DCMAKE_PROJECT_INCLUDE=" + rootProject.file("../short-paths.cmake").absolutePath.replace(File.separator, "/"))
            }
        }
    }
}
`
  }
  return result
})
