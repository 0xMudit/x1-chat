// X1 Chat starts its own offline GGUF engine and local chat server.
const { app, BrowserWindow, dialog } = require('electron')
const { spawn } = require('node:child_process')
const http = require('node:http')
const net = require('node:net')
const path = require('node:path')
const fs = require('node:fs')
const { initUpdater } = require('./updater.cjs')

const trayLaunch = process.platform==='win32' && process.argv.includes('--tray')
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
    show: false,
    width: 1280,
    height: 860,
    minWidth: 820,
    minHeight: 560,
    title: 'X1 Chat',
    icon: path.join(projectRoot, 'public', 'icons', 'icon-512.png'),
    backgroundColor: '#191817',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  // Keep the restore size, but start maximized on the first visible launch.
  // Maximizing a hidden window can show it, so defer that step for --tray.
  if (!process.env.X1_DESKTOP_SMOKE) {
    if (trayLaunch) mainWindow.once('show', () => mainWindow?.maximize())
    else {
      mainWindow.maximize()
      mainWindow.show()
    }
  }
  initUpdater(mainWindow)
  mainWindow.setMaxListeners(32)
  const yuri = require('./yuri.cjs').attachYuri(mainWindow, url, engine)
  if(yuri && !process.env.X1_DESKTOP_SMOKE) {
    require('./resident.cjs').resident(mainWindow,url,yuri,path.join(projectRoot,'public/icons/icon-192.png'))
  }
  mainWindow.loadURL(url)
  mainWindow.webContents.setWindowOpenHandler(({ url: target }) => {
    if (/^https?:\/\//i.test(target)) void require('./browsers.cjs').link(mainWindow,dialog,target)
    return { action: 'deny' }
  })
  mainWindow.webContents.on('will-navigate', (event, target) => {
    if (new URL(target).origin !== url) {
      event.preventDefault()
      if (/^https?:\/\//i.test(target)) void require('./browsers.cjs').link(mainWindow,dialog,target)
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
    win.show()
    win.focus()
  })
  app.whenReady().then(async () => {
    try {
      app.setAppUserModelId('com.x1chat.desktop')
      if (!trayLaunch && !process.env.X1_DESKTOP_SMOKE) {
        splash = new BrowserWindow({
          width: 440, height: 254, resizable: false, autoHideMenuBar: true,
          title: 'X1 Chat', backgroundColor: '#191817', icon: path.join(projectRoot, 'public/icons/icon-192.png'),
          webPreferences: { sandbox: true, nodeIntegration: false, contextIsolation: true },
        })
        const icon = fs.readFileSync(path.join(projectRoot, 'public/icons/icon-192.png')).toString('base64')
        const art = fs.readFileSync(path.join(projectRoot, 'public/valley.webp')).toString('base64')
        const html = `<body style="margin:0;background:#191817;color:#fff6ef;font:14px system-ui">
          <div style="height:100px;background:url(data:image/webp;base64,${art}) center 47%/cover"></div>
          <div style="display:flex;align-items:center;gap:14px;padding:24px"><img width="44" src="data:image/png;base64,${icon}">
          <div><b style="font-size:18px">X1 Chat</b><br><span style="color:#d3c9c0">Loading Qwen3.5 on your device…</span></div></div>
          <progress style="margin:0 24px;width:calc(100% - 48px);accent-color:#ff8058"></progress></body>`
        splash.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html))
      }
      const root = isDev ? projectRoot : process.resourcesPath
      const runtime = isDev ? path.join(root, 'runtime', 'win-x64') : path.join(root, 'engine')
      const port = await getFreePort()
      if (quitting) return
      let config={}
      try{config=JSON.parse(fs.readFileSync(path.join(app.getPath('userData'),'performance.json'),'utf8'))}catch{}
      async function boot(){
        engine=launchEngine(root,runtime,port,config)
        await engine.ready()
      }
      try{await boot()}catch(e){
        engine?.child.kill()
        if(quitting)return
        const dir=path.join(root,'model')
        const {models,repair}=require('./care.cjs')
        const {fileHash}=require('./release.cjs')
        const valid=await Promise.all(models.map(async ([name,hash])=>await fileHash(path.join(dir,name)).catch(()=>null)===hash))
        if(valid.every(Boolean)){
          if(/memory|allocat|paging file/i.test(e.message))throw Error('Windows could not allocate memory for the model. Close memory-heavy apps and restart X1 Chat.')
          throw e
        }
        const choice=await dialog.showOpenDialog({title:'Repair X1 Chat · Choose a folder containing both original GGUF files',properties:['openDirectory']})
        if(choice.canceled)throw Error('Repair cancelled. Reinstall with the Windows Setup file to restore the local model. Chats are stored separately.')
        await repair(dir,choice.filePaths[0])
        await boot()
      }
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
