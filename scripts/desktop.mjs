// One-command desktop launcher for X1 Chat.
// Builds the app if .next is missing, starts the production server,
// waits until it answers, and opens the default browser.

import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs'
import { spawn } from 'node:child_process'
import net from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const port = Number(process.env.PORT || 3000)
const url = `http://127.0.0.1:${port}`
const buildId = path.join(root, '.next', 'BUILD_ID')
const isWin = process.platform === 'win32'

function runAndWait(cmd, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      cwd: root,
      stdio: 'inherit',
      shell: isWin,
    })
    child.on('exit', (code) => {
      if (code === 0) resolve()
      else reject(new Error(`${cmd} ${args.join(' ')} exited with code ${code}`))
    })
    child.on('error', reject)
  })
}

function isPortBusy(targetPort) {
  return new Promise((resolve) => {
    const sock = net.connect({ host: '127.0.0.1', port: targetPort })
    sock.once('connect', () => {
      sock.destroy()
      resolve(true)
    })
    sock.once('error', () => resolve(false))
  })
}

function openBrowser(target) {
  if (process.env.X1_NO_BROWSER) return
  let cmd
  let args
  if (isWin) {
    cmd = 'cmd'
    args = ['/c', 'start', '', target]
  } else if (process.platform === 'darwin') {
    cmd = 'open'
    args = [target]
  } else {
    cmd = 'xdg-open'
    args = [target]
  }
  const child = spawn(cmd, args, { stdio: 'ignore', detached: true })
  child.on('error', () => console.log(`Open this URL in your browser: ${target}`))
  child.unref()
}

async function waitForServer(target, timeoutMs = 30000) {
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    try {
      const res = await fetch(target, { signal: AbortSignal.timeout(2000) })
      if (res.status < 500) return true
    } catch {
      // not ready yet
    }
    await new Promise((r) => setTimeout(r, 500))
  }
  return false
}

async function main() {
  mkdirSync(path.join(root, 'data'), { recursive: true })

  if (!existsSync(buildId)) {
    console.log('Building X1 Chat (first run)...')
    await runAndWait('npm', ['run', 'build'])
  }

  if (await isPortBusy(port)) {
    console.error(`Port ${port} is already in use. Stop the other app or start with: PORT=3001 npm run desktop`)
    process.exit(1)
  }

  console.log(`Starting X1 Chat at ${url} ...`)
  console.log('Keep this window open. Press Ctrl+C to stop.')

  const standaloneDir = path.join(root, '.next', 'standalone')
  const serverScript = path.join(standaloneDir, 'server.js')
  let server
  if (existsSync(serverScript)) {
    // The standalone server needs static files and public/ inside its folder.
    const staticSrc = path.join(root, '.next', 'static')
    const staticDest = path.join(standaloneDir, '.next', 'static')
    if (existsSync(staticSrc)) {
      rmSync(staticDest, { recursive: true, force: true })
      cpSync(staticSrc, staticDest, { recursive: true })
    }
    const publicSrc = path.join(root, 'public')
    const publicDest = path.join(standaloneDir, 'public')
    if (existsSync(publicSrc)) {
      rmSync(publicDest, { recursive: true, force: true })
      cpSync(publicSrc, publicDest, { recursive: true })
    }
    server = spawn(process.execPath, [serverScript], {
      cwd: root,
      stdio: 'inherit',
      env: { ...process.env, NODE_ENV: 'production', HOSTNAME: '127.0.0.1', PORT: String(port) },
    })
  } else {
    const nextBin = path.join(root, 'node_modules', 'next', 'dist', 'bin', 'next')
    server = spawn(process.execPath, [nextBin, 'start', '-p', String(port), '-H', '127.0.0.1'], {
      cwd: root,
      stdio: 'inherit',
    })
  }

  server.on('exit', (code) => process.exit(code ?? 0))
  process.on('SIGINT', () => {
    server.kill()
    process.exit(0)
  })
  process.on('SIGTERM', () => {
    server.kill()
    process.exit(0)
  })

  const ready = await waitForServer(url)
  if (ready) {
    console.log(`X1 Chat is ready at ${url}`)
    openBrowser(url)
  } else {
    console.error('Server did not answer in time. Check the log above.')
  }
}

main().catch((err) => {
  console.error(err.message || err)
  process.exit(1)
})
