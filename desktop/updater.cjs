// Windows beta updater. Trust the embedded release key, never a URL or a
// checksum supplied by GitHub alone. The full model installer is never selected.
const { app, ipcMain } = require('electron')
const { spawn } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const {receive} = require('./update-transfer.cjs')
const { repo, manifestName, rootURL, latest, authenticate, validFile, rebuild } = require('./release.cjs')
const key = fs.readFileSync(path.join(__dirname, 'update-public.pem'))
const api = 'https://api.github.com/repos/' + repo + '/releases?per_page=50'
const interval = 30 * 60 * 1000

async function get(url, limit, consume, offset=0, transfer) {
  const controller = new AbortController()
  if(transfer)transfer.controller=controller
  const timeout = setTimeout(() => controller.abort(), 20 * 60 * 1000)
  let stall
  function reset() {
    clearTimeout(stall)
    stall = setTimeout(() => controller.abort(), 45000)
  }
  try {
    reset()
    const headers={'User-Agent':'X1-Chat/'+app.getVersion(),'Accept-Encoding':'identity'}
    if(transfer)return await receive({url,limit,offset,headers,request:fetch,signal:controller.signal,
      write:consume,touch:reset,progress:transfer.progress,parallel:transfer.parallel})
    const response = await fetch(url, { signal: controller.signal, headers })
    if (!response.ok || !response.url.startsWith('https://')) throw Error('Update service unavailable')
    let count = offset
    for await (const chunk of response.body) {
      reset()
      count += chunk.length
      if (count > limit) throw Error('Update too large')
      await consume(chunk, count)
    }
    return count
  } finally {
    clearTimeout(stall)
    clearTimeout(timeout)
    controller.abort()
  }
}

async function json(url, limit) {
  const data = []
  await get(url, limit, chunk => data.push(chunk))
  return JSON.parse(Buffer.concat(data).toString('utf8'))
}

async function download(base, asset, dest, progress, transfer, attempt=0) {
  if(transfer.paused)throw Error('Paused')
  let offset=0
  const old=await fs.promises.lstat(dest).catch(()=>null)
  if(old){
    if(!old.isFile()||old.nlink!==1)throw Error('Unsafe update destination')
    if(old.size===asset.bytes && await validFile(dest,asset))return
    if(old.size>=asset.bytes||!old.size)await fs.promises.unlink(dest)
    else offset=old.size
  }
  const file=await fs.promises.open(dest,offset?'a':'wx')
  let retry=false, discard=false
  try{
    transfer.progress=progress
    transfer.parallel=attempt===0
    progress(offset,asset.bytes)
    const size=await get(base+asset.name,asset.bytes,chunk=>file.writeFile(chunk),offset,transfer)
    if(size!==asset.bytes)throw Error('Short download')
  }catch(e){
    if(transfer.paused||attempt>=2||e.code==='ENOSPC'||e.message==='Update too large')throw e
    discard=offset>0 && e.message==='Range unavailable'
    retry=true
  }finally{await file.close();transfer.controller=null}
  if(retry){
    if(discard)await fs.promises.unlink(dest)
    await new Promise(resolve=>setTimeout(resolve,750*(attempt+1)))
    return download(base,asset,dest,progress,transfer,attempt+1)
  }
  if(!await validFile(dest,asset)){
    await fs.promises.unlink(dest)
    throw Error('Update file verification failed')
  }
}

// Recheck the cached executable immediately before handing it to Windows.
function intact(file, asset) {
  const fd = fs.openSync(file, 'r')
  try {
    if (fs.fstatSync(fd).size !== asset.bytes) return false
    const hash = crypto.createHash('sha256')
    const block = Buffer.allocUnsafe(1024 * 1024)
    let n
    while ((n = fs.readSync(fd, block, 0, block.length, null))) hash.update(block.subarray(0,n))
    return hash.digest('hex') === asset.sha256
  } finally { fs.closeSync(fd) }
}

function initUpdater(win,metrics) {
  let state = { status: 'idle' }, busy = false, pending, restart = false
  const enabled = process.platform === 'win32' && app.isPackaged && !process.env.X1_DESKTOP_SMOKE && !app.getVersion().includes('-preview.')
  const transfer={paused:false,controller:null}
  const root = path.dirname(process.execPath)
  const cache = path.join(app.getPath('userData'), 'updates')
  const preference=path.join(app.getPath('userData'),'release-channel.txt')
  let track=app.getVersion().includes('-beta.')?'beta':'stable'
  try{
    const saved=fs.readFileSync(preference,'utf8').trim()
    if(['beta','stable'].includes(saved))track=saved
  }catch{}
  function show(next) {
    state = next
    if (!win.isDestroyed()) win.webContents.send('updater:status', state)
  }
  let requested = false
  async function check(manual = false) {
    if (pending || transfer.paused && !manual) return
    if(manual&&!busy)transfer.paused=false
    if (!enabled) {
      if (manual) show({status:'error',error:'Updates require the installed Windows app.'})
      return
    }
    const hold=path.join(cache,'restore-pause.txt')
    if(manual){try{fs.unlinkSync(hold)}catch{}}
    else try{if(fs.readFileSync(hold,'utf8')===app.getVersion())return}catch{}
    if (manual) requested = true
    if (busy) return
    busy = true
    show({status:'checking'})
    let version, temp, patch, fallback
    try {
      const list = await json(api, 8 * 1024 * 1024)
      if (!Array.isArray(list)) throw Error('Invalid release feed')
      version = latest(list, app.getVersion(),track)
      if (!version) {
        show(requested ? {status:'current',currentVersion:app.getVersion()} : {status:'idle'})
        return
      }
      const base = rootURL(version)
      const release = authenticate(await json(base + manifestName, 1024 * 1024), version, key)
      await fs.promises.mkdir(cache, { recursive: true })
      const file = path.join(cache, release.update.name)
      // Remove only files created by this updater, after a successful upgrade.
      for (const name of await fs.promises.readdir(cache)) {
        if (name==='X1-Chat-Update-'+app.getVersion()+'.exe')continue
        if (/^X1-Chat-Update-[\d.]+(?:-beta\.\d+)?\.exe(?:\.part|\.patch)?$/.test(name) && ![release.update.name,release.update.name+'.patch',release.update.name+'.fallback'].includes(name))
          await fs.promises.unlink(path.join(cache,name)).catch(() => {})
      }
      if (!await validFile(file, release.update)) {
        const disk = await fs.promises.statfs(cache)
        if (disk.bavail * disk.bsize < 3 * 1024 ** 3) throw Error('Free 3 GB for the update')
        await fs.promises.rm(file, { force:true })
        patch = file + '.patch'
        temp = file + '.part'
        fallback=file+'.fallback'
        await fs.promises.rm(temp,{force:true})
        let last=0, since=0, start=0, previous=0, speed=0, size=0
        const progress = (received,total) => {
          const now=Date.now()
          if(total!==size || received<previous){
            since=now; start=received; speed=0; size=total; last=0
          }
          previous=received
          if(now-last<300 && received!==total)return
          if(now-since>=1000){
            const measured=1000*(received-start)/(now-since)
            speed=speed?speed*0.7+measured*0.3:measured
            since=now; start=received
          }
          last=now
          show({status:'downloading',version,received,total,bytesPerSecond:Math.round(speed),kind:total===release.patch.bytes?'Patch':'App only',progress:Math.floor(100 * received / total)})
        }
        await download(base, release.patch, patch, progress, transfer)
        const ok = await rebuild(root, release, await fs.promises.readFile(patch), temp)
        if (!ok) {
          // An older runtime may have different bytes. This fallback still excludes both GGUFs.
          await fs.promises.unlink(temp)
          await download(base, release.update, fallback, progress, transfer)
          await fs.promises.rename(fallback,temp)
        }
        await fs.promises.rename(temp, file)
      }
      // Retain just the previous installed update for a user-approved recovery.
      await fs.promises.writeFile(path.join(cache,'previous-version.txt'),app.getVersion())
      pending = { file, asset: release.update }
      show({status:'downloaded', version})
    } catch (err) {
      console.warn('[x1] Update check:', err.message)
      if(transfer.paused){show({...state,status:'paused'});return}
      if (version || requested) {
        if(version)metrics?.update('failed')
        show({status:'error',version,error:!version
          ? 'Could not check GitHub. Check your connection and try again.'
          : err.message.startsWith('Free 3 GB') ? err.message
          : 'Could not verify or download this update. X1 Chat will retry automatically.'})
      } else show({status:'idle'})
    } finally {
      for (const item of [temp,...(pending?[patch,fallback]:[])]) if (item) await fs.promises.unlink(item).catch(() => {})
      requested = false
      busy = false
    }
  }
  ipcMain.handle('updater:get-state', () => state)
  const trusted = event => event.sender === win.webContents && event.senderFrame === win.webContents.mainFrame
  ipcMain.handle('updater:channel',(event,value)=>{
    if(!trusted(event))return
    if(value===undefined)return track
    if(!win.isFocused()||busy||pending||restart||!['beta','stable'].includes(value))return track
    fs.writeFileSync(preference+'.tmp',value,{mode:0o600})
    fs.renameSync(preference+'.tmp',preference)
    track=value
    transfer.paused=false
    show({status:'idle'})
    void check(true)
    return track
  })
  ipcMain.handle('updater:rollback',async event=>{
    if(!trusted(event)||!enabled||!win.isFocused()||busy||pending||restart)return 'Finish the current update first.'
    busy=true
    try{
      const previous=(await fs.promises.readFile(path.join(cache,'previous-version.txt'),'utf8')).trim()
      if(!/^\d+\.\d+\.\d+(?:-beta\.\d+)?$/.test(previous)||
        !require('./updater-core.cjs').isNewer(app.getVersion(),previous))return 'No previous version available.'
      const signed=authenticate(await json(rootURL(previous)+manifestName,1024*1024),previous,key)
      const file=path.join(cache,signed.update.name)
      if(!await validFile(file,signed.update))return 'The previous installer is missing or no longer matches.'
      if(!win.isFocused())return 'Return to Settings to retry.'
      const answer=await require('./popup.cjs').showMessageBox(win,{type:'warning',
        message:'Return to X1 Chat '+previous+'?',title:'Restore previous version',
        detail:'This restarts X1 Chat. Older versions may lack fixes. Back up your chats first. Automatic updates will pause until you check manually in a compatible build.',
        buttons:['Cancel','Restart and restore'],cancelId:0,defaultId:0})
      if(answer.response!==1 || win.isDestroyed())return 'Cancelled.'
      await fs.promises.writeFile(path.join(cache,'restore-pause.txt'),previous)
      pending={file,asset:signed.update}
      restart=true
      show({status:'installing',version:previous})
      setTimeout(()=>app.quit(),250)
      return 'Restarting…'
    }catch{return 'No verified previous installer available. Check your connection and try again.'}
    finally{busy=false}
  })
  // Keep discovery separate from restart so a check can never quit a running app.
  ipcMain.handle('updater:pause',event=>{
    if(trusted(event)&&state.status==='downloading'&&transfer.controller&&state.progress<100){
      transfer.paused=true;transfer.controller.abort()
    }
    return state
  })
  ipcMain.handle('updater:check', event => {
    if (trusted(event)) void check(true)
    return state
  })
  ipcMain.handle('updater:update', event => {
    if (!trusted(event)) return state
    if (pending && !restart) {
      restart = true
      show({status:'installing',version:state.version})
      setTimeout(() => app.quit(), 250)
    }
    return state
  })
  if (!enabled) return
  setTimeout(check, 4000).unref()
  setInterval(check, interval).unref()
  app.once('will-quit', () => {
    if (!pending) return
    try {
      if (!intact(pending.file, pending.asset)) throw Error('Staged installer changed')
      const child = spawn(pending.file, restart ? ['/S','--force-run'] : ['/S'], {
        detached:true, stdio:'ignore', windowsHide:true, cwd: cache
      })
      child.on('error', err => {metrics?.update('failed');console.warn('[x1] Installer launch:', err.message)})
      child.unref()
    } catch (err) { metrics?.update('failed');console.warn('[x1] Update skipped:', err.message) }
  })
}

module.exports = { initUpdater }
