const fs=require('node:fs/promises')
const path=require('node:path')
const os=require('node:os')
const catalog=require('./models.json')
const {validFile}=require('./release.cjs')
const starter=catalog[0]
const GiB=1024**3
const bytes=m=>m.files.reduce((n,f)=>n+f.bytes,0)

function evaluate({total,free,cores,disk},installed=[],current=starter.id,partial={}){
  // Shared graphics memory isn't extra RAM. Keep enough memory for a CPU fallback.
  const rows=catalog.map(m=>{
    const cached=installed.includes(m.id)
    const active=current===m.id
    const size=bytes(m)
    const reason=active||m===starter?'':Math.round(total/GiB)<m.ram?'Needs '+m.ram+' GB RAM':
      free<size+1.5*GiB?'Close other apps to free memory':
      !cached&&disk<size-(partial[m.id]||0)+GiB?'Not enough disk space':''
    return {id:m.id,bytes:size,ram:m.ram,repo:m.repo,cached,active,reason,vision:m===starter,partial:partial[m.id]||0}
  })
  const ceiling=cores<4?4:cores<6?8:cores<12?12:16
  const best=rows.filter(m=>!m.reason && m.ram<=ceiling && (m.ram===4 || free>=m.bytes+2*GiB)).at(-1)
  return {rows,recommended:best?.id||starter.id}
}

async function attemptDownload(dir,model,{progress=()=>{},signal,request=fetch}={}){
  await fs.mkdir(dir,{recursive:true})
  let completed=0
  const total=bytes(model)
  for(const spec of model.files){
    signal?.throwIfAborted()
    const file=path.join(dir,spec.name),part=file+'.partial'
    if(await validFile(file,spec)){completed+=spec.bytes;progress(completed,total);continue}
    const prev=await fs.lstat(part).catch(()=>null)
    if(prev&&(!prev.isFile()||prev.nlink!==1))throw Error('Invalid partial file.')
    let offset=prev?.size||0
    if(offset===spec.bytes&&await validFile(part,spec)){
      signal?.throwIfAborted()
      await fs.rename(part,file)
      completed+=spec.bytes
      progress(completed,total,'Verifying')
      continue
    }
    if(offset>=spec.bytes){await fs.unlink(part);offset=0}
    if(offset)progress(completed+offset,total)
    const stat=await fs.statfs(dir)
    if(stat.bavail*stat.bsize<spec.bytes-offset+GiB)throw Error('Free more disk space and try again.')
    const url='https://huggingface.co/'+model.repo+'/resolve/'+model.revision+'/'+encodeURIComponent(spec.name)
    const timeout=new AbortController()
    let timer
    const reset=()=>{clearTimeout(timer);timer=setTimeout(()=>timeout.abort(),60000)}
    try{
      reset()
      const res=await request(url,{headers:offset?{Range:'bytes='+offset+'-'}:{},
        signal:signal?AbortSignal.any([timeout.signal,signal]):timeout.signal})
      if([408,429,500,502,503,504].includes(res.status)){
        await res.body?.cancel()
        throw Error('Temporary download failure.')
      }
      if(res.status===200){
        if(offset && stat.bavail*stat.bsize+offset<spec.bytes+GiB)throw Error('Free more disk space and try again.')
        offset=0
      }
      else if(res.status!==206||!res.headers.get('content-range')?.startsWith('bytes '+offset+'-'))
        throw Error('Download unavailable. Check your internet connection and retry.')
      const handle=await fs.open(part,offset?'a':'w')
      try{
        for await(const chunk of res.body){
          reset()
          signal?.throwIfAborted()
          offset+=chunk.length
          if(offset>spec.bytes)throw Error('Unexpected model size.')
          await handle.writeFile(chunk)
          progress(completed+offset,total)
        }
      }finally{await handle.close()}
    }finally{clearTimeout(timer);timeout.abort()}
    if(offset!==spec.bytes)throw Error('Incomplete download. Retry to resume.')
    progress(completed+offset,total,'Verifying')
    if(!await validFile(part,spec)){
      await fs.unlink(part)
      throw Error('Model verification failed. Download again.')
    }
    signal?.throwIfAborted()
    await fs.rename(part,file)
    completed+=spec.bytes
  }
}

// Each attempt rechecks the partial file and resumes at its actual size.
async function download(dir,model,options={}){
  const wait=options.wait||require('node:timers/promises').setTimeout
  for(let attempt=0;;attempt++){
    try{return await attemptDownload(dir,model,options)}
    catch(error){
      options.signal?.throwIfAborted()
      const transient=error.name==='AbortError'||error.name==='TypeError'||
        /^(Temporary download failure|Incomplete download)/.test(error.message)
      if(!transient||attempt>=2)throw error
      await wait(1500*2**attempt,undefined,{signal:options.signal})
    }
  }
}
async function available(dir,m){
  for(const f of m.files){
    const stat=await fs.lstat(path.join(dir,f.name)).catch(()=>null)
    if(!stat?.isFile()||stat.size!==f.bytes)return false
  }
  return true
}

async function library({app,root,win,active}){
  const storage=path.join(app.getPath('userData'),'models')
  await fs.mkdir(storage,{recursive:true})
  const disk=await fs.statfs(storage)
  const info=await app.getGPUInfo('basic').catch(()=>null)
  const gpu=(info?.gpuDevice||[]).map(d=>d.deviceString||({4318:'NVIDIA',4098:'AMD',32902:'Intel'})[d.vendorId]).filter(Boolean).join(', ')||'Not identified'
  const machine={total:os.totalmem(),free:os.freemem(),cores:os.availableParallelism(),disk:disk.bavail*disk.bsize,gpu}
  const installed=[],partial={}
  for(const m of catalog){
    if(await available(m===starter?path.join(root,'model'):storage,m))installed.push(m.id)
    else if(m!==starter){
      const stat=await fs.lstat(path.join(storage,m.files[0].name+'.partial')).catch(()=>null)
      if(stat?.isFile()&&stat.nlink===1&&stat.size<=m.files[0].bytes)partial[m.id]=stat.size
    }
  }
  return {...evaluate(machine,installed,active(),partial),machine}
}

async function removeModel(dir,id,current){
  const model=catalog.find(m=>m.id===id)
  if(!model||model===starter||current===id)throw Error('Protected model')
  for(const spec of model.files)for(const ending of ['', '.partial']){
    const file=path.join(dir,spec.name+ending)
    try{await fs.unlink(file)}catch(e){if(e.code!=='ENOENT')throw e}
  }
}

function attachModels({register,app,root,win,active,switchTo,engine}){
  let controller,phase
  const state=()=>library({app,root,win,active})
  const notify=value=>{
    phase=value
    if(!win.isDestroyed())win.webContents.send('yuri:model-progress',value)
  }
  register('model-library',async()=>{
    if(engine.initialized && !await engine.initialized)throw Error('Local model unavailable')
    return {...await state(),phase,hardware:await engine.hardware()}
  })
  register('model-manage',async input=>{
    if(!engine.switchTo)return {error:'Wait for the local model to start.'}
    if(!win.isFocused()||controller)return {error:'Return to X1 and wait for the current operation.'}
    controller=new AbortController()
    try{
      if(input?.op==='import'){
        const pick=await require('electron').dialog.showOpenDialog(win,{title:'Copy a trusted text GGUF into X1 Chat',properties:['openFile'],filters:[{name:'GGUF model',extensions:['gguf']}]})
        if(!pick.canceled){
          try{await require('./import-model.cjs').importModel(path.join(app.getPath('userData'),'models'),pick.filePaths[0],catalog)}
          catch(e){return {error:e.message.startsWith('Choose ')||e.message.startsWith('Free up')?e.message:'Could not import this model. Check its GGUF header and available storage.'}}
        }
      }else if(input?.op==='remove'){
        const item=catalog.find(m=>m.id===input.id)
        if(!item||item===starter||item.id===active())throw Error()
        const answer=await require('./popup.cjs').showMessageBox(win,{type:'question',title:'X1 Chat',
          message:'Remove '+item.id+' from this PC?',detail:'This also clears any partial download. Your chats will stay.',
          buttons:['Cancel','Remove model'],cancelId:0,defaultId:0})
        if(answer.response===1){
          await removeModel(path.join(app.getPath('userData'),'models'),item.id,active())
          if(item.local)catalog.splice(catalog.indexOf(item),1)
        }
      }else if(input?.op==='processor')engine.processor(input.id)
      else if(input?.op==='benchmark')await engine.benchmark()
      else throw Error()
      return {}
    }catch{return {error:'Could not complete that action. Wait for any reply to finish and try again.'}}
    finally{controller=null}
  })
  register('model-cancel',()=>{if(phase?.stage==='Downloading')controller?.abort()})
  win.once('closed',()=>controller?.abort())
  register('model-select',async input=>{
    if(!engine.switchTo)return {error:'Wait for the local model to start.'}
    const installedOnly=typeof input!=='string'
    const id=installedOnly?input?.installed:input
    const model=catalog.find(m=>m.id===id)
    if(!model||controller||!win.isFocused())return {error:'Focus X1 Chat and wait for any active download.'}
    controller=new AbortController()
    try{
      const row=(await state()).rows.find(r=>r.id===id)
      if(row.reason)return {error:row.reason}
      const dir=model===starter?path.join(root,'model'):path.join(app.getPath('userData'),'models')
      let last=0
      notify({id,stage:row.cached?'Verifying':'Downloading',received:0,total:row.bytes})
      if(installedOnly||model.local){
        for(const spec of model.files)if(!await validFile(path.join(dir,spec.name),spec))return {error:'This local model needs repair. Choose another model.'}
      }else await download(dir,model,{signal:controller.signal,progress:(received,total,stage='Downloading')=>{
        if(Date.now()-last>200||stage!=='Downloading'||received===total){notify({id,stage,received,total});last=Date.now()}
      }})
      if(controller.signal.aborted)throw Error('Cancelled')
      notify({id,stage:'Loading',received:row.bytes,total:row.bytes})
      await switchTo(model,dir)
      if(!engine.sample&&!win.isDestroyed())await engine.benchmark().catch(()=>{})
      return {id:active()}
    }catch{
      return {id:active(),error:controller.signal.aborted?'Download paused. Select again to resume.':'Could not load that model. Check free memory, disk space and your connection. Your current model is shown below.'}
    }finally{controller=null;notify(null)}
  })
}
module.exports={catalog,starter,download,available,attachModels,evaluate,removeModel}
