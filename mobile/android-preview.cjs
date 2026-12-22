const { spawnSync } = require('node:child_process')
const { readFileSync } = require('node:fs')
const path = require('node:path')

const llama = path.join(__dirname, 'node_modules', 'llama.rn')
const { artifacts } = require(path.join(llama, 'install/native-artifacts.json'))
const native = artifacts.find((item) => item.name === 'android-jni-libs')
if (readFileSync(path.join(llama, native.markerPath), 'utf8').trim() !== native.sha256)
  throw Error('Run npm ci to install the matching llama.rn libraries.')

// Keep a generic engine, ARM acceleration and native x86-64 for emulators.
const excludes = ['v8', 'v8_2', 'v8_2_dotprod', 'v8_2_i8mm', 'v8_2_dotprod_i8mm']
  .map((variant) => '**/librnllama_' + variant + '.so')
  .join(',')
const windows = process.platform === 'win32'
const args = [
  ':app:assembleRelease',
  // Extract ARM libraries at install time. Android translation otherwise
  // directs SoLoader to an x86_64 directory inside an ARM-only APK.
  '-Pexpo.useLegacyPackaging=true',
  '-Pandroid.enableMinifyInReleaseBuilds=false',
  '-Pandroid.enableShrinkResourcesInReleaseBuilds=false',
  '--console=plain',
  '--max-workers=1',
  '-Dorg.gradle.jvmargs=-Xmx1536m -XX:MaxMetaspaceSize=768m -Dfile.encoding=UTF-8',
  '-Pkotlin.compiler.execution.strategy=in-process',
  '-Porg.gradle.parallel=false',
  '-PreactNativeArchitectures=arm64-v8a,x86_64',
  '-PrnllamaBuildFromSource=false',
  '-PrnllamaVariants=rnllama,rnllama_v8_2_dotprod_i8mm_hexagon_opencl,rnllama_x86_64',
  '-Pandroid.packagingOptions.excludes=' + excludes,
]
const result = spawnSync(
  windows ? 'cmd.exe' : './gradlew',
  windows ? ['/d', '/s', '/c', 'gradlew.bat ' + args.map((arg) => '"' + arg + '"').join(' ')] : args,
  {
    cwd: path.join(__dirname, 'android'),
    stdio: 'inherit',
    windowsVerbatimArguments: windows,
    env: { ...process.env, NODE_ENV: 'production', EXPO_USE_METRO_WORKSPACE_ROOT: '0' },
  },
)
if (result.error) throw result.error
process.exitCode = result.status ?? 1
