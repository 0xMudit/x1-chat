// X1 Chat starts its own offline GGUF engine and local chat server.
const { app, BrowserWindow, dialog: nativeDialog } = require('electron')
const dialog = require('./popup.cjs')
const { spawn } = require('node:child_process')
const http = require('node:http')
const net = require('node:net')
const path = require('node:path')
const fs = require('node:fs')
const { randomBytes } = require('node:crypto')
const { initialModel, nativeLoader } = require('./startup.cjs')

const launchVersion = 'v' + app.getVersion().replace(/[^0-9a-zA-Z.+-]/g, '')
const trayLaunch = process.platform==='win32' && process.argv.includes('--tray')
const isDev = !app.isPackaged
const projectRoot = isDev ? path.join(__dirname, '..') : path.join(process.resourcesPath, 'app')
const serverDir = isDev ? path.join(projectRoot, '.next', 'standalone') : projectRoot
const serverScript = path.join(serverDir, 'server.js')
const { launchEngine } = require('./engine.cjs')
let engine, mainWindow, serverProcess, splash, splashState = null
let loader, loaderVisible=false, opening=true
const root = isDev ? projectRoot : process.resourcesPath
const runtime = isDev ? path.join(root, 'runtime', 'win-x64') : path.join(root, 'engine')
const smoke=process.env.X1_DESKTOP_SMOKE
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
      let settled=false
      const done=ok=>{
        if(settled)return
        settled=true
        if(ok || quitting || Date.now()-started>=timeoutMs)return resolve(ok)
        setTimeout(attempt,Math.min(150,30+(Date.now()-started)/16))
      }
      const req = http.get(url, (res) => {
        res.resume()
        done(res.statusCode>=200 && res.statusCode<400)
      })
      req.on('error', () => done(false))
      req.setTimeout(2000, () => req.destroy())
    }
    attempt()
  })
}

// ── Local server ──

async function startServer(connection) {
  if (!fs.existsSync(serverScript)) {
    throw new Error(`Server build not found at ${serverScript}. Run "npm run build" first.`)
  }

  const dataDir = isDev
    ? path.join(projectRoot, 'data')
    : path.join(app.getPath('userData'), 'data')
  fs.mkdirSync(dataDir, { recursive: true })
  const dbPath = process.env.X1_DB_PATH || path.join(dataDir, 'x1chat.db')

  let port = await getFreePort()
  for(let i=0;port===connection.port && i<4;i++)port=await getFreePort()
  if(quitting || port===connection.port)throw Error('Unable to allocate a local server port. Please restart X1 Chat.')
  const url = `http://127.0.0.1:${port}`

  serverProcess = spawn(process.execPath, [serverScript], {
    cwd: serverDir, windowsHide:true,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      HOSTNAME: '127.0.0.1',
      PORT: String(port),
      ELECTRON_RUN_AS_NODE: '1',
      X1_DB_PATH: dbPath,
      X1_ENGINE_URL: 'http://127.0.0.1:'+connection.port,
      X1_ACTIVE_MODEL: selection(),
      X1_ENGINE_KEY: connection.key,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  serverProcess.once('error',()=>log('Workspace server could not launch'))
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

async function createWindow(url) {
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
  if (trayLaunch) mainWindow.once('show', () => mainWindow?.maximize())
  const metrics = !smoke ? require('./analytics-ipc.cjs').attach(mainWindow,url) : null
  require('./library-store.cjs').attach(mainWindow,url)
  require('./updater.cjs').initUpdater(mainWindow,metrics)
  if(!smoke)void engine.initialized.then(ready=>{
    if(ready && !quitting && mainWindow){
      openQuick=require('./quick.cjs').attach(mainWindow,url)
      if(quickRequested&&!opening){openQuick();quickRequested=false}
    }
  })
  mainWindow.setMaxListeners(32)
  const yuri = require('./yuri.cjs').attachYuri(mainWindow, url, engine, metrics)
  if(yuri) {
    require('./resident.cjs').resident(mainWindow,url,yuri,path.join(projectRoot,'public/icons/icon-192.png'))
  }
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

  await mainWindow.loadURL(url)
  if(quitting || !mainWindow)return
  if (smoke) {
      if(smoke==='loader' && !loaderVisible)throw Error('Native startup window was not shown')
      log('smoke ok')
      mainWindow.webContents
        .executeJavaScript('typeof window.x1Updater === "object" && typeof window.yuri?.connections === "function" && typeof window.yuri?.toolRequest === "function" ? "updater-bridge-ok" : "missing"')
        .then(result => log(result))
        .catch(() => log('bridge check failed'))
      const wait = process.env.X1_DESKTOP_SMOKE === 'update' ? 4000 : 1800
      setTimeout(() => app.quit(), wait)
  } else if (!trayLaunch || restoreRequested) {
    mainWindow.maximize()
    mainWindow.show()
  }
}

function updateSplash(label, progress) {
  splashState = { label, progress }
  loader?.update(label,progress)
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

function fallbackSplash(){
        if (!opening || quitting || splash) return
        splash = new BrowserWindow({
          width: 498, height: 318, useContentSize: true, resizable: false, autoHideMenuBar: true,
          title: 'X1 Chat', backgroundColor: '#121218', icon: path.join(projectRoot, 'public/icons/icon-192.png'),
          webPreferences: { sandbox: true, nodeIntegration: false, contextIsolation: true },
        })
        const icon = fs.readFileSync(path.join(projectRoot, 'public/icons/icon-192.png')).toString('base64')
        const art = fs.readFileSync(path.join(projectRoot, 'public/valley.webp')).toString('base64')
        const html = `<body style="margin:0;background:#121218;color:#fff5e9;font:14px system-ui;text-align:center">
          <div style="height:180px;background:linear-gradient(transparent 52%,#121218),url(data:image/webp;base64,${art}) center/cover"></div>
          <div style="display:flex;align-items:center;justify-content:center;gap:14px;margin-top:-22px;text-align:left">
          <img width="54" src="data:image/png;base64,${icon}">
          <div><b style="font-size:28px">X1 Chat</b><br><small style="color:#ffa178;font-size:14px">${launchVersion.replace('-beta.', ' &middot; Beta ')}</small></div></div>
          <span style="display:block;color:#cac6d1;margin:18px 16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">Opening your workspace…</span>
          <progress style="width:262px;height:6px;accent-color:#ff8058"></progress></body>`
        splash.webContents.once('did-finish-load', () => {
          if (splashState) updateSplash(splashState.label, splashState.progress)
        })
        splash.once('closed',()=>{if(opening && !quitting)app.quit()})
        splash.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html)).catch(()=>{})
}

let restoreRequested=false, openQuick
let quickRequested=process.argv.includes('--x1-quick')
if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  if (!trayLaunch && (!smoke || smoke==='loader')) {
    const fallback=()=>{loaderVisible=false;void app.whenReady().then(fallbackSplash)}
    if(process.platform==='win32'){
      loader=nativeLoader({runtime, version:launchVersion, cancel:()=>app.quit(), fallback,
        visible:()=>{loaderVisible=true;log('native loader ready')}})
    }else fallback()
  }
  // Reduce idle heap growth on small Windows PCs. Keep normal V8 defaults elsewhere.
  if(process.platform==='win32' && require('node:os').totalmem()<=8*1024**3)
    app.commandLine.appendSwitch('js-flags','--optimize-for-size')
  app.on('second-instance', (_,args=[]) => {
    if(args.includes('--x1-quick')){
      if(openQuick){openQuick();return}
      quickRequested=true
    }
    restoreRequested=true
    if(opening)loader?.focus()
    const win = opening?splash:mainWindow
    if (!win || win.isDestroyed()) return
    if (win.isMinimized()) win.restore()
    win.show()
    win.focus()
  })
  app.whenReady().then(async () => {
    try {
      app.setAppUserModelId(app.getVersion().includes('-preview.')?'com.x1chat.preview':'com.x1chat.desktop')
      const port = await getFreePort()
      if (quitting) return
      // The workspace and inference worker can start independently on repeat launches.
      const key=randomBytes(32).toString('hex')
      const server=startServer({port,key}).then(url=>({url}),error=>({error}))
      const {starter,catalog,download}=require('./model-library.cjs')
      const base=path.join(root,'model')
      const {validFile}=require('./release.cjs')
      updateSplash('Verifying local model…')
      const selected=fs.existsSync(selection())?fs.readFileSync(selection(),'utf8').trim():''
      await require('./import-model.cjs').discover(path.join(app.getPath('userData'),'models'),catalog)
      const saved=catalog.find(m=>m.id===selected)
      const storage=path.join(app.getPath('userData'),'models')
      const plan=initialModel({starter,saved,storage,free:require('node:os').freemem(),validFile})
      async function prepareStarter(){
        updateSplash('Checking the starter model…')
        if((await Promise.all(starter.files.map(spec=>validFile(path.join(base,spec.name),spec)))).every(Boolean))return
        if(quitting)throw Error('Closing')
        let last=0
        await download(base,starter,{progress:(received,total,stage='Downloading')=>{
          if(quitting || Date.now()-last<220 && received!==total)return
          last=Date.now()
          const percent=Math.floor(received*100/total)
          const label=stage+' Qwen 0.8B · '+percent+'% of '+Math.ceil(total/1048576)+' MiB'
          updateSplash(label, received/total)
        }}).catch(()=>{throw Error('The first download needs internet access and free disk space. Reopen X1 Chat to resume the verified 0.8B model download.')})
      }
      let config={}
      try{
        const {mode,idle}=JSON.parse(fs.readFileSync(path.join(app.getPath('userData'),'performance.json'),'utf8'))
        config={mode,idle}
      }catch{}
      const acceleration=require('./acceleration.cjs')
      const prefs=path.join(app.getPath('userData'),'processor.txt')
      let mode=app.getVersion().includes('-preview.')?'cpu':'auto',fallback=false
      try{mode=fs.readFileSync(prefs,'utf8')}catch{}
      let discovery=mode==='cpu'?null:acceleration.probe(runtime)
      config.idle=require('./care.cjs').idleMode(config.idle)
      engine={idle:config.idle}
      const early=process.platform==='win32' && !smoke && await require('./model-library.cjs').available(base,starter)
      async function initialize(){
        const initial=await plan
        if(quitting)return
        if(initial===starter)await prepareStarter()
        let devices=discovery?await discovery:[]
        if(quitting)return
        if(!['auto','cpu',...devices.filter(d=>!d.blocked).map(d=>d.id)].includes(mode))mode='auto'
        const stopWorker=async child=>{
          if(!child.pid||child.exitCode!==null||child.signalCode!==null)return
          const ended=new Promise(resolve=>child.once('exit',resolve))
          child.kill()
          await ended
        }
        let starting
        app.on('before-quit',()=>starting?.kill())
        function useCpuAfterFailure(){
          fallback=true
          mode='cpu'
          try{fs.writeFileSync(prefs,'cpu')}catch{ /* keep this session usable even when storage is full */ }
        }
        async function load(model,dir,key){
          const device=acceleration.choose(devices,mode,model.files[0].bytes)
          try{
            return await acceleration.start({device,stop:stopWorker,closing:()=>quitting,
              failed:useCpuAfterFailure,
              launch:target=>{
                const worker=launchEngine(root,runtime,port,{...config,key,device:target,id:model.id,
                  file:model===starter?undefined:path.join(dir,model.files[0].name)})
                starting=worker.child
                return worker
              }})
          }finally{starting=undefined}
        }
        async function boot(){
          if(quitting)throw Error('Closing')
          if(initial!==starter){
            updateSplash('Loading '+initial.id+'…')
            try{Object.assign(engine,await load(initial,storage,key));return}
            catch(error){
              if(quitting)throw error
              await prepareStarter()
            }
          }
          updateSplash('Loading '+starter.id+'…')
          Object.assign(engine,await load(starter,base,key))
        }
        try{await boot()}catch(e){
          engine?.child?.kill()
          if(quitting)return
          const dir=path.join(root,'model')
          const {models,repair}=require('./care.cjs')
          const {fileHash}=require('./release.cjs')
          const valid=await Promise.all(models.map(async ([name,hash])=>await fileHash(path.join(dir,name)).catch(()=>null)===hash))
          if(quitting)return
          if(valid.every(Boolean)){
            if(/memory|allocat|paging file/i.test(e.message))throw Error('Windows could not allocate memory for the model. Close memory-heavy apps and restart X1 Chat.')
            throw e
          }
          const choice=await nativeDialog.showOpenDialog({title:'Repair X1 Chat · Choose a folder containing both original GGUF files',properties:['openDirectory']})
          if(choice.canceled)throw Error('Repair cancelled. Reopen X1 Chat while online to restore the local model. Chats are stored separately.')
          await repair(dir,choice.filePaths[0])
          await boot()
        }
        if (quitting) return
        const canRecover=require('./engine.cjs').recoveryBudget()
        const monitor=worker=>worker.child.once('exit',async()=>{
          if(quitting || engine.child!==worker.child || switching)return
          switching=true
          const active=catalog.find(model=>model.id===worker.id)
          const notify=message=>{
            if(mainWindow&&!mainWindow.isDestroyed())mainWindow.webContents.send('updater:engine',message)
          }
          try{
            if(active && canRecover()){
              notify('Restarting the local model…')
              if(worker.backend!=='CPU')useCpuAfterFailure()
              await activate(active,active===starter?base:storage)
              if(!quitting)notify('Local model ready. Retry any interrupted message.')
              return
            }
          }catch{ /* Keep history and settings accessible when recovery fails. */ }
          finally{switching=false}
          if(!quitting&&mainWindow&&!mainWindow.isDestroyed()){
            notify('Model stopped. Select a model to retry.')
            void dialog.showMessageBox(mainWindow,{type:'error',message:'The local model stopped',
              detail:'Your chats are still here. Free some memory and select the model again. Interrupted requests will not be repeated.'}).catch(()=>{})
          }
        })
        let switching=false
        const original=engine.key
        engine.hardware=async()=>{
          discovery??=acceleration.probe(runtime)
          devices=await discovery
          return {devices,mode,fallback,backend:engine.backend,sample:engine.sample}
        }
        engine.processor=value=>{
          if(!['auto','cpu',...devices.filter(d=>!d.blocked).map(d=>d.id)].includes(value))throw Error('Invalid processor')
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
          if(engine.id===model.id && engine.child.exitCode===null && engine.child.signalCode===null)return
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
        if(quitting)return
        if(engine.child.exitCode!==null)throw Error('The model did not start. Please restart X1 Chat.')
        if(selected!==engine.id)fs.writeFileSync(selection(),engine.id)
      }
      await require('./startup.cjs').openWorkspace({
        engine, initialize, early, closing:()=>quitting,
        open:async()=>{
          updateSplash('Opening your workspace…')
          const {url,error}=await server
          if(error)throw error
          if(quitting)return
          await createWindow(url)
          opening=false
          loader?.close()
          if(quickRequested&&openQuick){openQuick();quickRequested=false}
          splash?.destroy()
          splash=null
        },
        offline:async error=>{
          if(mainWindow)await dialog.showMessageBox(mainWindow,{type:'error',
            message:'The local model could not start',
            detail:error.message+' You can still read chats and write drafts.'})
        }
      })
    } catch (err) {
      if(smoke){console.error(err.message);process.exitCode=1;app.quit();return}
      if (!quitting) {
        loader?.close()
        splash?.hide()
        await dialog.showMessageBox(null,{type:'error',message:'X1 Chat could not start',detail:err.message})
      }
      app.quit()
    }
  })
  app.on('window-all-closed', () => app.quit())
  app.on('before-quit', () => {
    quitting = true
    loader?.close()
    serverProcess?.kill()
    engine?.child?.kill()
  })
}
