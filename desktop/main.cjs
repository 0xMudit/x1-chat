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
let engine, mainWindow, serverProcess, splash, splashState = null
const {starter,catalog,available,download}=require('./model-library.cjs')
let quitting = false
const selection=()=>path.join(app.getPath('userData'),'selected-model.txt')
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
      X1_ACTIVE_MODEL: selection(),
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
  if(yuri) {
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
        .executeJavaScript('typeof window.x1Updater === "object" && typeof window.yuri?.connections === "function" && typeof window.yuri?.toolRequest === "function" ? "updater-bridge-ok" : "missing"')
        .then(result => log(result))
        .catch(() => log('bridge check failed'))
      const wait = process.env.X1_DESKTOP_SMOKE === 'update' ? 4000 : 1800
      setTimeout(() => app.quit(), wait)
    })
  }
}

function updateSplash(label, progress) {
  splashState = { label, progress }
  if (!splash || splash.isDestroyed()) return
  const determinate = typeof progress === 'number' && Number.isFinite(progress)
  splash.setProgressBar(determinate ? progress : 2)
  const bar = determinate
    ? `p.max=100;p.value=${Math.floor(progress * 100)}`
    : 'p.removeAttribute("value");p.removeAttribute("max")'
  void splash.webContents.executeJavaScript(
    `(()=>{const p=document.querySelector("progress"),s=document.querySelector("span");if(p){${bar}}if(s)s.textContent=${JSON.stringify(label)}})()`
  ).catch(() => {})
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
          <div><b style="font-size:18px">X1 Chat</b><br><span style="color:#d3c9c0">Setting up X1 Chat…</span></div></div>
          <progress style="margin:0 24px;width:calc(100% - 48px);accent-color:#ff8058"></progress></body>`
        splash.webContents.once('did-finish-load', () => {
          if (splashState) updateSplash(splashState.label, splashState.progress)
        })
        splash.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html))
      }
      const root = isDev ? projectRoot : process.resourcesPath
      const runtime = isDev ? path.join(root, 'runtime', 'win-x64') : path.join(root, 'engine')
      const base=path.join(root,'model')
      const {validFile}=require('./release.cjs')
      updateSplash('Verifying local model…')
      if(!(await Promise.all(starter.files.map(spec=>validFile(path.join(base,spec.name),spec)))).every(Boolean)){
        let last=0
        await download(base,starter,{progress:(received,total,stage='Downloading')=>{
          if(!splash || splash.isDestroyed() || Date.now()-last<220 && received!==total)return
          last=Date.now()
          const percent=Math.floor(received*100/total)
          const label=stage+' Qwen 0.8B · '+percent+'% of '+Math.ceil(total/1048576)+' MiB'
          updateSplash(label, received/total)
        }}).catch(()=>{throw Error('The first download needs internet access and free disk space. Reopen X1 Chat to resume the verified 0.8B model download.')})
      }
      const port = await getFreePort()
      if (quitting) return
      updateSplash('Initializing local AI engine…')
      let config={}
      try{
        const {mode,idle}=JSON.parse(fs.readFileSync(path.join(app.getPath('userData'),'performance.json'),'utf8'))
        config={mode,idle}
      }catch{}
      const acceleration=require('./acceleration.cjs')
      const prefs=path.join(app.getPath('userData'),'processor.txt')
      let mode='auto',fallback=false
      try{mode=fs.readFileSync(prefs,'utf8')}catch{}
      const devices=await acceleration.probe(runtime)
      if(!['auto','cpu',...devices.map(d=>d.id)].includes(mode))mode='auto'
      const stopWorker=async child=>{
        if(!child.pid||child.exitCode!==null||child.signalCode!==null)return
        const ended=new Promise(resolve=>child.once('exit',resolve))
        child.kill()
        await ended
      }
      let starting
      app.on('before-quit',()=>starting?.kill())
      async function load(model,dir,key){
        const device=acceleration.choose(devices,mode,model.files[0].bytes)
        try{
          return await acceleration.start({device,stop:stopWorker,closing:()=>quitting,
            failed:()=>{fallback=true;mode='cpu';try{fs.writeFileSync(prefs,'cpu')}catch{}},
            launch:target=>{
              const worker=launchEngine(root,runtime,port,{...config,key,device:target,id:model.id,
                file:model===starter?undefined:path.join(dir,model.files[0].name)})
              starting=worker.child
              return worker
            }})
        }finally{starting=undefined}
      }
      async function boot(){engine=await load(starter,base)}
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
        if(choice.canceled)throw Error('Repair cancelled. Reopen X1 Chat while online to restore the local model. Chats are stored separately.')
        await repair(dir,choice.filePaths[0])
        await boot()
      }
      if (quitting) return
      const monitor=worker=>worker.child.once('exit',()=>{
        if (!quitting && engine.child===worker.child && !switching) {
          dialog.showErrorBox('X1 Chat', 'The local model stopped. Please restart X1 Chat.')
          app.quit()
        }
      })
      let switching=false
      engine.id=starter.id
      const original=engine.key
      engine.hardware=()=>({devices,mode,fallback,backend:engine.backend,sample:engine.sample})
      engine.processor=value=>{
        if(!['auto','cpu',...devices.map(d=>d.id)].includes(value))throw Error('Invalid processor')
        fs.writeFileSync(prefs,value)
        mode=value
        fallback=false
      }
      engine.benchmark=async()=>engine.sample=await acceleration.measure(engine)
      const activate=async (model,dir)=>{
        if(quitting)throw Error('Closing')
        const next=await load(model,dir,original)
        Object.assign(engine,next)
        monitor(next)
      }
      engine.switchTo=async (model,dir)=>{
        if(switching||quitting)throw Error('Busy')
        if(engine.id===model.id)return
        switching=true
        const previous=catalog.find(m=>m.id===engine.id)
        try{
          await stopWorker(engine.child)
          try{
            await activate(model,dir)
            fs.writeFileSync(selection(),model.id)
          }catch(error){
            if(!quitting){
              await stopWorker(engine.child)
              await activate(previous,path.join(app.getPath('userData'),'models'))
            }
            throw error
          }
        }finally{switching=false}
      }
      monitor({...engine})
      const selected=fs.existsSync(selection())?fs.readFileSync(selection(),'utf8'):''
      const saved=catalog.find(m=>m.id===selected)
      const storage=path.join(app.getPath('userData'),'models')
      if(saved && saved!==starter && await available(storage,saved)){
        const enough=require('node:os').freemem()>saved.files[0].bytes+1.5*1024**3
        if(enough && await require('./release.cjs').validFile(path.join(storage,saved.files[0].name),saved.files[0]))
          await engine.switchTo(saved,storage).catch(()=>{})
      }
      if(quitting)return
      if(engine.child.exitCode!==null)throw Error('The model did not start. Please restart X1 Chat.')
      fs.writeFileSync(selection(),engine.id)
      const url = await startServer()
      if (quitting) return
      createWindow(url)
      splash?.destroy()
      splash = null
    } catch (err) {
      if(process.env.X1_DESKTOP_SMOKE){console.error(err.message);app.exit(1);return}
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
