// Stages the standalone server for the packaged desktop app.
// electron-builder skips a root-level node_modules folder in extraResources,
// and Next tracing does not copy better-sqlite3's native prebuilds.
// So we copy everything into desktop-server/app and let electron-builder
// copy that folder into resources/app.

import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const out = path.join(root, 'desktop-server')
const appDir = path.join(out, 'app')
const standalone = path.join(root, '.next', 'standalone')

function copyDir(src, dest) {
  if (!existsSync(src)) return
  rmSync(dest, { recursive: true, force: true })
  cpSync(src, dest, { recursive: true })
}

if (!existsSync(path.join(standalone, 'server.js'))) {
  throw new Error('Server build not found. Run "npm run build" first.')
}

rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })
copyDir(standalone, appDir)
rmSync(path.join(appDir, 'data'), { recursive: true, force: true })
copyDir(path.join(root, '.next', 'static'), path.join(appDir, '.next', 'static'))
copyDir(path.join(root, 'public'), path.join(appDir, 'public'))
copyDir(
  path.join(root, 'node_modules', 'better-sqlite3'),
  path.join(appDir, 'node_modules', 'better-sqlite3')
)

console.log('Prepared desktop server in', path.relative(root, appDir))
