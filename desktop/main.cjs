// X1 Chat starts its own offline GGUF engine and local chat server.
const { app, BrowserWindow, dialog, shell } = require('electron')
const { spawn } = require('node:child_process')
const http = require('node:http')
const net = require('node:net')
const path = require('node:path')
const fs = require('node:fs')
const { initUpdater } = require('./updater.cjs')

const isDev = !app.isPackaged
const projectRoot = isDev ? path.join(__dirname, '..') : path.join(process.resourcesPath, 'app')
const serverDir = isDev ? path.join(projectRoot, '.next', 'standalone') : projectRoot
const serverScript = path.join(serverDir, 'server.js')
const { launchEngine } = require('./engine.cjs')
let engine, mainWindow, serverProcess, splash
let quitting = false
function log(...args) { console.log('[x1]', ...args) }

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

// ── Local server ──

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
      X1_ENGINE_URL: engine.url,
      X1_ENGINE_KEY: engine.key,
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

// ── Window ──

function createWindow(url) {
  mainWindow = new BrowserWindow({
    show: !process.env.X1_DESKTOP_SMOKE,
    width: 1280,
    height: 860,
    minWidth: 820,
    minHeight: 560,
    title: 'X1 Chat',
    icon: path.join(projectRoot, 'public', 'icons', 'icon-512.png'),
    backgroundColor: '#000000',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  initUpdater(mainWindow)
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
      mainWindow.webContents
        .executeJavaScript('typeof window.x1Updater === "object" ? "updater-bridge-ok" : "missing"')
        .then(result => log(result))
        .catch(() => log('bridge check failed'))
      const wait = process.env.X1_DESKTOP_SMOKE === 'update' ? 4000 : 400
      setTimeout(() => app.quit(), wait)
    })
  }
}

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    const win = mainWindow || splash
    if (!win || win.isDestroyed()) return
    if (win.isMinimized()) win.restore()
    win.focus()
  })
  app.whenReady().then(async () => {
    try {
      app.setAppUserModelId('com.x1chat.desktop')
      if (!process.env.X1_DESKTOP_SMOKE) {
        splash = new BrowserWindow({
          width: 420, height: 190, resizable: false, autoHideMenuBar: true,
          title: 'X1 Chat', backgroundColor: '#10131c',
          webPreferences: { sandbox: true, nodeIntegration: false, contextIsolation: true },
        })
        const html = '<body style="background:#10131c;color:white;font:15px system-ui;padding:20px"><strong style="font-size:21px">X1 Chat</strong><p>Loading Qwen3.5 on your device…</p><progress style="width:100%;accent-color:#79aaff"></progress></body>'
        splash.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html))
      }
      const root = isDev ? projectRoot : process.resourcesPath
      const runtime = isDev ? path.join(root, 'runtime', 'win-x64') : path.join(root, 'engine')
      const port = await getFreePort()
      if (quitting) return
      engine = launchEngine(root, runtime, port)
      await engine.ready()
      if (quitting) return
      engine.child.once('exit', () => {
        if (!quitting) {
          dialog.showErrorBox('X1 Chat', 'The local model stopped. Please restart X1 Chat.')
          app.quit()
        }
      })
      const url = await startServer()
      if (quitting) return
      createWindow(url)
      splash?.destroy()
      splash = null
    } catch (err) {
      if (!quitting) dialog.showErrorBox('X1 Chat could not start', err.message)
      app.quit()
    }
  })
  app.on('window-all-closed', () => app.quit())
  app.on('before-quit', () => {
    quitting = true
    serverProcess?.kill()
    engine?.child.kill()
  })
}
