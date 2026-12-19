// Launches X1 Chat as a desktop app (Electron window).
// Builds the standalone server on first run, then starts Electron.

import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import './prepare-yuri.mjs'

const require = createRequire(import.meta.url)
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const isWin = process.platform === 'win32'
const buildId = path.join(root, '.next', 'BUILD_ID')
const standaloneDir = path.join(root, '.next', 'standalone')

function runAndWait(cmd, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { cwd: root, stdio: 'inherit', shell: isWin })
    child.on('exit', (code) => {
      if (code === 0) resolve()
      else reject(new Error(`${cmd} ${args.join(' ')} exited with code ${code}`))
    })
    child.on('error', reject)
  })
}

function copyDir(src, dest) {
  if (!existsSync(src)) return
  rmSync(dest, { recursive: true, force: true })
  cpSync(src, dest, { recursive: true })
}

async function main() {
  if (!existsSync(buildId) || !existsSync(path.join(standaloneDir, 'server.js'))) {
    console.log('Building X1 Chat (first run)...')
    await runAndWait('npm', ['run', 'build'])
  }

  mkdirSync(path.join(root, 'data'), { recursive: true })
  copyDir(path.join(root, '.next', 'static'), path.join(standaloneDir, '.next', 'static'))
  copyDir(path.join(root, 'public'), path.join(standaloneDir, 'public'))
  copyDir(
    path.join(root, 'node_modules', 'better-sqlite3'),
    path.join(standaloneDir, 'node_modules', 'better-sqlite3')
  )
  copyDir(
    path.join(root, 'node_modules', 'better-sqlite3'),
    path.join(standaloneDir, 'node_modules', 'better-sqlite3')
  )

  let electronPath
  try {
    electronPath = require('electron')
  } catch {
    console.error('Electron is not installed. Run: npm install')
    process.exit(1)
  }

  const child = spawn(electronPath, [path.join(root, 'desktop', 'main.cjs')], {
    cwd: root,
    stdio: 'inherit',
  })
  child.on('exit', (code) => process.exit(code ?? 0))
  process.on('SIGINT', () => {
    child.kill()
    process.exit(0)
  })
  process.on('SIGTERM', () => {
    child.kill()
    process.exit(0)
  })
}

main().catch((err) => {
  console.error(err.message || err)
  process.exit(1)
})
