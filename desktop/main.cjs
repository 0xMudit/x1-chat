// X1 Chat desktop shell (Electron main process).
// Starts the bundled Next.js standalone server on a free local port,
// then shows it in a native window.

const { app, BrowserWindow, dialog, shell } = require('electron')
const { spawn } = require('node:child_process')
const http = require('node:http')
const net = require('node:net')
const path = require('node:path')
const fs = require('node:fs')

const isDev = !app.isPackaged
const projectRoot = isDev ? path.join(__dirname, '..') : path.join(process.resourcesPath, 'app')
const serverDir = isDev ? path.join(projectRoot, '.next', 'standalone') : projectRoot
const serverScript = path.join(serverDir, 'server.js')

let mainWindow = null
let serverProcess = null

function log(...args) {
  console.log('[x1]', ...args)
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer()
    srv.unref()
    srv.on('error', reject)
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address()
      srv.close(() => resolve(port))
    })
  })
}

function waitForServer(url, timeoutMs) {
  const started = Date.now()
  return new Promise((resolve) => {
    const attempt = () => {
      const req = http.get(url, (res) => {
        res.resume()
        resolve(res.statusCode < 500)
      })
      req.on('error', () => {
        if (Date.now() - started > timeoutMs) resolve(false)
        else setTimeout(attempt, 300)
      })
      req.setTimeout(2000, () => req.destroy())
    }
    attempt()
  })
}

async function startServer() {
  if (!fs.existsSync(serverScript)) {
    throw new Error(`Server build not found at ${serverScript}. Run "npm run build" first.`)
  }

  const dataDir = isDev
    ? path.join(projectRoot, 'data')
    : path.join(app.getPath('userData'), 'data')
  fs.mkdirSync(dataDir, { recursive: true })
  const dbPath = process.env.X1_DB_PATH || path.join(dataDir, 'x1chat.db')

  const port = await getFreePort()
  const url = `http://127.0.0.1:${port}`

  serverProcess = spawn(process.execPath, [serverScript], {
    cwd: serverDir,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      HOSTNAME: '127.0.0.1',
      PORT: String(port),
      ELECTRON_RUN_AS_NODE: '1',
      X1_DB_PATH: dbPath,
      OLLAMA_URL: process.env.OLLAMA_URL || 'http://127.0.0.1:11434',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  serverProcess.stdout.on('data', (d) => process.stdout.write(`[server] ${d}`))
  serverProcess.stderr.on('data', (d) => process.stderr.write(`[server] ${d}`))
  serverProcess.on('exit', (code) => {
    log('Server exited with code', code)
    serverProcess = null
  })

  const ready = await waitForServer(url, 30000)
  if (!ready) throw new Error('The local server did not start in time.')
  return url
}

function createWindow(url) {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 820,
    minHeight: 560,
    title: 'X1 Chat',
    backgroundColor: '#0e0a1a',
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  mainWindow.loadURL(url)
  mainWindow.webContents.setWindowOpenHandler(({ url: target }) => {
    if (/^https?:\/\//i.test(target)) shell.openExternal(target)
    return { action: 'deny' }
  })
  mainWindow.webContents.on('will-navigate', (event, target) => {
    if (!target.startsWith(url)) {
      event.preventDefault()
      if (/^https?:\/\//i.test(target)) shell.openExternal(target)
    }
  })
  mainWindow.on('closed', () => {
    mainWindow = null
  })

  if (process.env.X1_DESKTOP_SMOKE) {
    mainWindow.webContents.once('did-finish-load', () => {
      log('smoke ok')
      setTimeout(() => app.quit(), 400)
    })
  }
}

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })

  app.whenReady().then(async () => {
    try {
      if (process.platform === 'win32') app.setAppUserModelId('com.x1chat.desktop')
      const url = await startServer()
      log('Server ready at', url)
      createWindow(url)
    } catch (err) {
      dialog.showErrorBox('X1 Chat could not start', String(err && err.message ? err.message : err))
      app.quit()
    }
  })

  app.on('window-all-closed', () => {
    app.quit()
  })

  app.on('before-quit', () => {
    if (serverProcess) {
      serverProcess.kill()
      serverProcess = null
    }
  })
}
