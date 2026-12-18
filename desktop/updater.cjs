// Desktop auto-updater: checks GitHub releases (or X1_UPDATE_URL), downloads
// the new installer with progress events, then launches it and quits.

const { app, ipcMain, shell } = require('electron')
const { spawn } = require('node:child_process')
const fs = require('node:fs')
const http = require('node:http')
const https = require('node:https')
const path = require('node:path')
const { URL } = require('node:url')
const { isNewer, normalizeRelease, pickAsset, downloadFile } = require('./updater-core.cjs')

const DEFAULT_FEED = 'https://api.github.com/repos/0xMudit/x1-chat/releases/latest'
const CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000 // every 6 hours
const CHECK_DELAY_MS = Number(process.env.X1_UPDATE_CHECK_DELAY_MS) || 3500

let mainWindow = null
let status = { status: 'idle' }
let release = null
let checkTimer = null
let downloading = false

function log(...args) {
  console.log('[x1:updater]', ...args)
}

function setStatus(next) {
  status = next
  if (process.env.X1_DESKTOP_SMOKE) log('state', JSON.stringify(next))
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('updater:status', status)
  }
}

function getJson(url, redirects = 0) {
  return new Promise((resolve, reject) => {
    let parsed
    try { parsed = new URL(url) } catch { reject(new Error('Invalid update URL')); return }
    if (!/^https?:$/.test(parsed.protocol)) { reject(new Error('Unsupported update URL')); return }
    const client = parsed.protocol === 'https:' ? https : http
    const req = client.get(
      parsed,
      {
        headers: {
          'User-Agent': `X1-Chat/${app.getVersion()}`,
          Accept: 'application/json',
        },
      },
      res => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume()
          if (redirects >= 5) { reject(new Error('Too many redirects')); return }
          resolve(getJson(new URL(res.headers.location, url).toString(), redirects + 1))
          return
        }
        if (res.statusCode < 200 || res.statusCode >= 300) {
          res.resume()
          reject(new Error(`Update feed returned HTTP ${res.statusCode}`))
          return
        }
        let body = ''
        res.setEncoding('utf8')
        res.on('data', chunk => { body += chunk })
        res.on('end', () => {
          try { resolve(JSON.parse(body)) }
          catch { reject(new Error('Invalid update feed JSON')) }
        })
      }
    )
    req.on('error', reject)
    req.setTimeout(15000, () => req.destroy(new Error('Update check timed out')))
  })
}

async function checkForUpdates() {
  if (!app.isPackaged && !process.env.X1_UPDATE_URL) return null
  if (downloading) return null
  const feedUrl = process.env.X1_UPDATE_URL || DEFAULT_FEED
  try {
    const data = await getJson(feedUrl)
    const parsed = normalizeRelease(data)
    if (!parsed) return null
    const currentVersion = app.getVersion()
    if (!isNewer(parsed.version, currentVersion)) {
      log('up to date', currentVersion)
      return null
    }
    const asset = pickAsset(parsed.assets, process.platform)
    if (!asset) {
      log('update found but no installer asset for', process.platform)
      return null
    }
    release = { ...parsed, asset }
    log('update available', parsed.version, asset.name)
    setStatus({
      status: 'available',
      version: parsed.version,
      currentVersion,
      size: asset.size || 0,
      notes: parsed.notes || '',
    })
    return status
  } catch (err) {
    // Update checks are best-effort: never interrupt the user on network errors.
    log('check failed:', err && err.message ? err.message : err)
    return null
  }
}

async function startDownload() {
  if (downloading) return
  if (!release || !release.asset) return
  if (status.status !== 'available' && status.status !== 'error') return

  downloading = true
  const asset = release.asset
  const version = release.version
  const dir = path.join(app.getPath('temp'), 'x1-chat-update')
  const safeName = path.basename(asset.name).replace(/[^\w.\- ]+/g, '_') || 'X1-Chat-Update.exe'
  const filePath = path.join(dir, safeName)

  try {
    fs.mkdirSync(dir, { recursive: true })
    try { fs.rmSync(filePath, { force: true }) } catch {}
    setStatus({ status: 'downloading', version, progress: 0, received: 0, total: asset.size || 0 })

    await downloadFile(
      asset.url,
      filePath,
      (received, total) => {
        const denominator = total || asset.size || 0
        const progress = denominator > 0 ? Math.min(100, Math.round((received / denominator) * 100)) : 0
        setStatus({
          status: 'downloading',
          version,
          progress,
          received,
          total: denominator,
        })
      },
      0,
      { 'User-Agent': `X1-Chat/${app.getVersion()}` }
    )

    log('download complete', filePath)
    setStatus({ status: 'downloaded', version, progress: 100, filePath })
    // Give the UI a moment to show 100%, then launch the installer automatically.
    setTimeout(() => installUpdate(), 900)
  } catch (err) {
    log('download failed:', err && err.message ? err.message : err)
    setStatus({
      status: 'error',
      version,
      error: err && err.message ? err.message : 'Update failed',
    })
  } finally {
    downloading = false
  }
}

function installUpdate() {
  if (!status.filePath) return
  const filePath = status.filePath
  const version = status.version
  if (process.env.X1_DESKTOP_SMOKE) {
    log('smoke: skipping installer launch', filePath)
    return
  }
  setStatus({ status: 'installing', version, progress: 100 })

  try {
    if (process.platform === 'win32') {
      // Launch the NSIS installer once this app has quit so it can replace files.
      app.once('will-quit', () => {
        try {
          const child = spawn(filePath, [], { detached: true, stdio: 'ignore' })
          child.unref()
        } catch (err) {
          log('failed to launch installer:', err && err.message ? err.message : err)
        }
      })
      setTimeout(() => app.quit(), 600)
    } else {
      if (process.platform === 'linux') {
        try { fs.chmodSync(filePath, 0o755) } catch {}
      }
      shell.openPath(filePath).catch(() => {})
      setStatus({
        status: 'installing',
        version,
        progress: 100,
        message: 'The installer was opened. Follow its steps to finish updating.',
      })
    }
  } catch (err) {
    log('install failed:', err && err.message ? err.message : err)
    setStatus({ status: 'error', version, error: err && err.message ? err.message : 'Install failed' })
  }
}

function initUpdater(win) {
  mainWindow = win

  ipcMain.handle('updater:get-state', () => status)
  ipcMain.handle('updater:update', async () => {
    if (status.status === 'available' || status.status === 'error') {
      startDownload().catch(() => {})
    }
    return status
  })

  const firstCheck = () => {
    if (process.env.X1_DESKTOP_SMOKE === 'update') {
      checkForUpdates().then(found => {
        if (found && found.status === 'available') startDownload().catch(() => {})
      })
    } else {
      setTimeout(() => checkForUpdates(), CHECK_DELAY_MS)
    }
  }
  if (win.webContents.isLoading()) {
    win.webContents.once('did-finish-load', firstCheck)
  } else {
    firstCheck()
  }

  checkTimer = setInterval(() => { checkForUpdates() }, CHECK_INTERVAL_MS)
  if (checkTimer.unref) checkTimer.unref()
}

module.exports = { initUpdater, checkForUpdates }
