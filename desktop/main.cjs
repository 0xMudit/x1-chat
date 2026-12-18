// X1 Chat desktop shell (Electron main process).
// 1. Makes sure Ollama is running and a local model exists.
// 2. Starts the bundled Next.js standalone server on a free local port.
// 3. Shows the app in a native window.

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
const DEFAULT_MODEL = 'llama3.2'

// Use the GPU for rendering and keep the UI responsive when the window is in
// the background.
app.commandLine.appendSwitch('enable-gpu-rasterization')
app.commandLine.appendSwitch('enable-zero-copy')
app.commandLine.appendSwitch('ignore-gpu-blocklist')
app.commandLine.appendSwitch('disable-renderer-backgrounding')
app.commandLine.appendSwitch('disable-background-timer-throttling')

// Max-performance settings for an Ollama server that this app starts.
const OLLAMA_PERF_ENV = {
  OLLAMA_FLASH_ATTENTION: '1',
  OLLAMA_KV_CACHE_TYPE: 'q8_0',
  OLLAMA_NUM_PARALLEL: '1',
  OLLAMA_MAX_LOADED_MODELS: '1',
  OLLAMA_KEEP_ALIVE: '-1',
}

let mainWindow = null
let serverProcess = null

function log(...args) {
  console.log('[x1]', ...args)
}

function getOllamaUrl() {
  return (process.env.OLLAMA_URL || 'http://127.0.0.1:11434').replace(/\/+$/, '')
}

function getJson(url, timeoutMs) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, (res) => {
      let body = ''
      res.setEncoding('utf8')
      res.on('data', (chunk) => {
        body += chunk
      })
      res.on('end', () => {
        if (res.statusCode >= 400) {
          reject(new Error(`HTTP ${res.statusCode}`))
          return
        }
        try {
          resolve(JSON.parse(body))
        } catch (err) {
          reject(err)
        }
      })
    })
    req.on('error', reject)
    req.setTimeout(timeoutMs, () => req.destroy(new Error('timeout')))
  })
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

// ── Ollama preflight ──

function findOllamaBinary() {
  const candidates = []
  if (process.env.OLLAMA_BIN) candidates.push(process.env.OLLAMA_BIN)
  if (process.platform === 'win32') {
    if (process.env.LOCALAPPDATA) {
      candidates.push(path.join(process.env.LOCALAPPDATA, 'Programs', 'Ollama', 'ollama.exe'))
    }
    if (process.env.ProgramFiles) {
      candidates.push(path.join(process.env.ProgramFiles, 'Ollama', 'ollama.exe'))
    }
  } else if (process.platform === 'darwin') {
    candidates.push(
      '/Applications/Ollama.app/Contents/Resources/ollama',
      '/usr/local/bin/ollama',
      '/opt/homebrew/bin/ollama'
    )
  } else {
    candidates.push('/usr/local/bin/ollama', '/usr/bin/ollama')
  }
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate
  }
  return 'ollama'
}

function startOllama() {
  try {
    const child = spawn(findOllamaBinary(), ['serve'], {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
      env: { ...process.env, ...OLLAMA_PERF_ENV },
    })
    child.on('error', () => {})
    child.unref()
    log('Started Ollama')
  } catch {
    // fall through to the wait loop
  }
}

async function waitForOllama(url, timeoutMs) {
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    try {
      return await getJson(`${url}/api/tags`, 2000)
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 750))
    }
  }
  return null
}

async function ensureOllama() {
  const url = getOllamaUrl()
  try {
    return await getJson(`${url}/api/tags`, 2500)
  } catch {
    // not running yet: try to start it
  }

  log('Ollama is not running, trying to start it...')
  startOllama()
  const tags = await waitForOllama(url, 30000)
  if (tags) {
    log('Ollama is ready')
    return tags
  }

  const res = await dialog.showMessageBox({
    type: 'error',
    title: 'Ollama is required',
    message: 'X1 Chat needs Ollama to run local AI models.',
    detail:
      'Ollama was not found or did not start. Install it from ollama.com, start it, then open X1 Chat again.',
    buttons: ['Open Ollama download page', 'Quit'],
    defaultId: 0,
    cancelId: 1,
  })
  if (res.response === 0) shell.openExternal('https://ollama.com/download')
  return null
}

function createSetupWindow(title, status) {
  const win = new BrowserWindow({
    width: 480,
    height: 200,
    resizable: false,
    minimizable: false,
    maximizable: false,
    title: 'X1 Chat setup',
    icon: path.join(projectRoot, 'public', 'icons', 'icon-512.png'),
    autoHideMenuBar: true,
    backgroundColor: '#000000',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })
  const html = `<!doctype html><html><body style="margin:0;font-family:system-ui,sans-serif;background:#000000;color:#f5f5f7;display:flex;flex-direction:column;justify-content:center;padding:26px;box-sizing:border-box;height:100vh">
    <div style="font-size:17px;font-weight:700;margin-bottom:10px">${title}</div>
    <div id="status" style="font-size:13px;color:#b9b2d6;word-break:break-word">${status}</div>
  </body></html>`
  win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html))
  return win
}

function updateSetupStatus(win, text) {
  if (!win || win.isDestroyed()) return
  const safe = JSON.stringify(String(text).slice(-160))
  win.webContents
    .executeJavaScript(`(() => { const el = document.getElementById('status'); if (el) el.textContent = ${safe} })()`)
    .catch(() => {})
}

function stripAnsi(text) {
  return text.replace(/\x1b\[[0-9;]*[A-Za-z]/g, '')
}

function pullModel(model) {
  const win = createSetupWindow(`Downloading ${model}`, 'Starting download...')
  return new Promise((resolve) => {
    const child = spawn(findOllamaBinary(), ['pull', model], { windowsHide: true })
    const onData = (buf) => {
      const parts = stripAnsi(buf.toString())
        .split(/[\r\n]+/)
        .map((s) => s.trim())
        .filter(Boolean)
      if (parts.length) updateSetupStatus(win, parts[parts.length - 1])
    }
    child.stdout.on('data', onData)
    child.stderr.on('data', onData)
    child.on('error', () => resolve(false))
    child.on('exit', (code) => resolve(code === 0))
  }).then((ok) => {
    if (!win.isDestroyed()) win.destroy()
    return ok
  })
}

async function ensureModel(tags) {
  const models = Array.isArray(tags && tags.models) ? tags.models : []
  if (models.length > 0) {
    log('Models available:', models.map((m) => m.name).join(', '))
    return true
  }

  const choice = await dialog.showMessageBox({
    type: 'question',
    title: 'Download a model',
    message: 'No local AI model is installed yet.',
    detail: `X1 Chat can download ${DEFAULT_MODEL} (about 2 GB) now. This needs internet and may take a few minutes.`,
    buttons: [`Download ${DEFAULT_MODEL}`, 'Quit'],
    defaultId: 0,
    cancelId: 1,
  })
  if (choice.response !== 0) return false

  log('Downloading model', DEFAULT_MODEL)
  const ok = await pullModel(DEFAULT_MODEL)
  if (!ok) {
    await dialog.showMessageBox({
      type: 'error',
      title: 'Download failed',
      message: `Could not download ${DEFAULT_MODEL}.`,
      detail: 'Check your internet connection and Ollama, then start X1 Chat again.',
    })
    return false
  }

  // Confirm a model is there now
  try {
    const fresh = await getJson(`${getOllamaUrl()}/api/tags`, 3000)
    if (Array.isArray(fresh.models) && fresh.models.length > 0) return true
  } catch {
    // fall through
  }
  return true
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
      OLLAMA_URL: getOllamaUrl(),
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
      const tags = await ensureOllama()
      if (!tags) {
        app.quit()
        return
      }
      const ready = await ensureModel(tags)
      if (!ready) {
        app.quit()
        return
      }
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
