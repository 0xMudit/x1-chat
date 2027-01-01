import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { access, readFile, writeFile } from 'node:fs/promises'
import os from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

export const STARTUP_BENCHMARKS = {
  cold_launch: {
    id: 'cold_launch',
    name: 'Cold launch',
    description: 'First launch after reboot or full process exit with no warmed engine or OS cache.',
    preconditions: [
      'X1 Chat and llama-server.exe are not running',
      'Model files are installed locally and OS file cache is cold',
    ],
    startEvent: 'shortcut click',
    endEvent: 'first useful answer',
  },
  warm_launch: {
    id: 'warm_launch',
    name: 'Warm launch',
    description: 'Relaunch shortly after quitting X1 Chat while model files remain in OS cache.',
    preconditions: [
      'X1 Chat was recently launched and closed cleanly',
      'Model files are already installed and verified locally',
    ],
    startEvent: 'shortcut click',
    endEvent: 'first useful answer',
  },
  tray_restore: {
    id: 'tray_restore',
    name: 'Tray restore',
    description: 'Restore X1 Chat from the Windows system tray while running in the background.',
    preconditions: [
      'X1 Chat is running minimized to the system tray',
      'Local engine and server are already initialized',
    ],
    startEvent: 'tray click',
    endEvent: 'first useful answer',
  },
}

/**
 * @returns {string}
 */
export function detectWindowsBuild() {
  if (process.platform !== 'win32') return 'unknown'
  try {
    return os.release() || 'unknown'
  } catch {
    return 'unknown'
  }
}

/**
 * @param {string} targetDir
 * @returns {string}
 */
export function detectDiskType(targetDir) {
  if (process.platform !== 'win32' || !targetDir) return 'unknown'
  try {
    const match = resolve(targetDir).match(/^([A-Za-z]):/)
    if (!match) return 'unknown'
    const drive = match[1].toUpperCase()
    const command =
      `Get-PhysicalDisk -DeviceNumber (Get-Partition -DriveLetter ${drive} | ` +
      `Select-Object -First 1 -ExpandProperty DiskNumber) | Select-Object -ExpandProperty MediaType`
    const output = execFileSync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', command],
      { encoding: 'utf8', windowsHide: true, timeout: 5000 }
    ).trim()
    return output || 'unknown'
  } catch {
    return 'unknown'
  }
}

/**
 * @param {{
 *   benchmark: string,
 *   appVersion?: string | null,
 *   windowsBuild?: string,
 *   diskType?: string,
 *   installedModel?: string | null,
 *   downloadsNeeded?: boolean,
 *   timings?: Record<string, number | null>,
 * }} options
 */
export function createStartupBenchmarkReport({
  benchmark,
  appVersion = null,
  windowsBuild = 'unknown',
  diskType = 'unknown',
  installedModel = null,
  downloadsNeeded = false,
  timings = {},
}) {
  if (typeof benchmark !== 'string' || !Object.hasOwn(STARTUP_BENCHMARKS, benchmark)) {
    const valid = Object.keys(STARTUP_BENCHMARKS).join(', ')
    throw new Error(`Unknown startup benchmark "${String(benchmark)}". Expected one of: ${valid}`)
  }
  const spec = STARTUP_BENCHMARKS[benchmark]
  return {
    schemaVersion: 1,
    recordedAt: new Date().toISOString(),
    benchmark: {
      ...spec,
      preconditions: [...spec.preconditions],
    },
    environment: {
      appVersion,
      windowsBuild: windowsBuild || 'unknown',
      diskType: diskType || 'unknown',
      installedModel,
      downloadsNeeded: Boolean(downloadsNeeded),
    },
    timings: timings && typeof timings === 'object' ? { ...timings } : {},
  }
}

function parseArgs(argv) {
  let root = ''
  let firstRun = false
  let benchmark = ''
  let reportPath = ''
  let printReport = false
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--first-run') {
      firstRun = true
    } else if (arg === '--print-report') {
      printReport = true
    } else if (arg === '--benchmark') {
      const value = argv[++i]
      if (!value) throw new Error('Missing value for --benchmark')
      benchmark = value
    } else if (arg === '--report') {
      const value = argv[++i]
      if (!value) throw new Error('Missing value for --report')
      reportPath = value
    } else if (!arg.startsWith('--') && !root) {
      root = arg
    }
  }
  return { root, firstRun, benchmark, reportPath, printReport }
}

async function digest(file) {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(file)) hash.update(chunk)
  return hash.digest('hex')
}

async function main() {
  const { root: rootArg, firstRun, benchmark, reportPath, printReport } = parseArgs(process.argv.slice(2))
  if (benchmark && !Object.hasOwn(STARTUP_BENCHMARKS, benchmark)) {
    const valid = Object.keys(STARTUP_BENCHMARKS).join(', ')
    throw new Error(`Unknown startup benchmark "${benchmark}". Expected one of: ${valid}`)
  }

  const root = rootArg || join(process.env.LOCALAPPDATA, 'Programs', 'x1-chat')
  const resources = join(root, 'resources')
  const app = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
  const installed = JSON.parse(await readFile(join(resources, 'app', 'package.json'), 'utf8'))
  assert.equal(installed.version, app.version, 'Installed desktop server version differs from source')
  await access(join(root, 'X1 Chat.exe'))
  await access(join(resources,'selected-text.ps1'))
  // An incomplete review window would silently cancel desktop actions.
  const { listPackage } = await import('@electron/asar')
  const packaged = new Set(listPackage(join(resources, 'app.asar')).map(name => name.replaceAll('\\','/')))
  for (const name of ['popup.html', 'popup.cjs', 'popup-preload.cjs', 'popup.bundle.js', 'popup.bundle.css']) {
    assert.ok(packaged.has('/desktop/' + name), 'Missing review component ' + name)
  }
  console.log('Verified desktop review components')
  await access(join(resources, 'engine', 'llama-server.exe'))
  await access(join(resources, 'engine', 'X1Loader.exe'))
  for (const file of ['vulkan/ggml-vulkan.dll', 'vulkan/llama-server.exe', 'speech/whisper-cli.exe', 'speech/whisper.dll'])
    await access(join(resources, 'engine', file))
  const yuri = join(resources, 'engine', 'YuriWindow.exe')
  await access(yuri)
  const probe = execFileSync(yuri, [], { input: JSON.stringify({ op: 'list' }), encoding: 'utf8', windowsHide: true, timeout: 15000 })
  assert.ok(Array.isArray(JSON.parse(probe).windows), 'Yuri could not enumerate windows')
  const { default: library } = await import('../desktop/model-library.cjs')
  const models = library.starter.files
  assert.equal(models.length, 2)
  const modelDir = join(resources, 'model')
  const downloadsNeeded = !(await library.available(modelDir, library.starter))
  if (firstRun) {
    assert.equal(downloadsNeeded, true)
    for (let attempt = 0; attempt < 3; attempt++) {
      try { await library.download(modelDir, library.starter); break }
      catch (err) { if (attempt === 2) throw err; await new Promise(resolve => setTimeout(resolve, 4000)) }
    }
  }
  for (const { name, sha256: source } of models) {
    const actual = await digest(join(modelDir, name))
    assert.equal(actual, source, 'Installed model mismatch: ' + name)
    console.log('Verified', name, actual)
  }
  console.log('Verified installed X1 Chat', app.version)

  const browserDriver = join(resources, 'app', 'automation', 'driver.cjs')
  execFileSync(process.execPath, ['-e', "if(typeof require(process.argv[1]).launch!=='function')throw Error('Missing browser driver')", browserDriver], { windowsHide: true, timeout: 30000 })
  await access(join(resources, 'app', 'automation', 'licenses.txt'))
  console.log('Verified browser driver')

  // Run from the installed folder so missing native modules fail the release.
  const speech = join(resources, 'app', 'public', 'yuri', 'speech.js')
  const probeVoice = "require(process.argv[1])({data:{text:'Hey, Yuri.',speed:1,mix:.77}}).then(r=>{if(!r.audio||r.audio.length<8000)throw Error(r.error||'No audio');console.log(r.audio.length)})"
  const samples = execFileSync(process.execPath, ['-e', probeVoice, speech], { encoding: 'utf8', windowsHide: true, timeout: 90000 })
  console.log('Verified local speech samples', samples.trim())
  await access(join(resources, 'engine', 'YuriPractice.exe'))
  await access(join(resources, 'app', 'public', 'offline', 'pdf.worker.min.mjs'))

  if (benchmark || reportPath || printReport) {
    const report = createStartupBenchmarkReport({
      benchmark: benchmark || 'cold_launch',
      appVersion: app.version,
      windowsBuild: detectWindowsBuild(),
      diskType: detectDiskType(root),
      installedModel: library.starter.id,
      downloadsNeeded,
      timings: {},
    })
    const json = JSON.stringify(report, null, 2)
    if (reportPath) await writeFile(resolve(reportPath), json + '\n', 'utf8')
    if (printReport) console.log(json)
  }
}

const isDirectRun = Boolean(
  process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
if (isDirectRun) {
  await main()
}
