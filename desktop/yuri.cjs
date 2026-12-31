const fs = require('node:fs')
const path = require('node:path')
const { spawn } = require('node:child_process')
const { randomUUID } = require('node:crypto')
const windows = process.env.SystemRoot || 'C:\\Windows'
const system = path.join(windows,'System32')
const applications = new Map([
  ['calculator', [path.join(system,'calc.exe'), 'Calculator']],
  ['notepad', [path.join(system,'notepad.exe'), 'Notepad']],
  ['file explorer', [path.join(windows,'explorer.exe'), 'File Explorer']],
  ['paint', [path.join(system,'mspaint.exe'), 'Paint']],
])
const folders = new Map([['downloads','downloads'],['documents','documents'],['pictures','pictures'],['desktop','desktop'],['music','music']])
const simple = new Map([
  ['open practice pads','practice'],...['close task browser','continue browser then summarize','continue browser then read page','continue browser then list links','continue browser then summarize then save notes'].map(key=>[key,'browser']),...['open firefox','open brave','open chrome'].map(key=>[key,'browser']),...['go back','go forward','next tab','previous tab','scroll down','scroll up'].map(key=>[key,'browser']),
  ['what time is it','time'], ['tell me the time','time'], ['what is the time','time'],
  ['what is the date','date'], ['what day is it','date'], ['today’s date','date'],
  ['open settings','settings'],['open windows settings','settings'],
  ['dark mode','dark'],['light mode','light'],['switch to light mode','light'],['switch to dark mode','dark'],
  ['help','help'],['what can you do','help'],['stop','stop'],['cancel','stop'], ['stop listening','stop'], ['stop yuri','stop'],['stop task','stop'],['cancel task','stop'],['cancel yuri','stop'],
  ['describe this window','screen'], ['what is on my screen','screen'], ['read my screen','screen'],
])
const targets = [...applications.keys(), ...folders.keys()]
const commands = [...simple.keys(), ...targets.flatMap(x=>['open '+x,'launch '+x]),'open my downloads','open my documents','open my pictures']
function plan(text) {
  if (typeof text !== 'string' || !text.trim() || text.length > 1000 || /[\x00-\x08\x0b-\x1f]/.test(text)) return {kind:'invalid'}
  const request = text.trim().replace(/^(?:hey\s+)?yuri[,\s]+/i,'').replace(/^(?:please|can you|could you)\s+/i,'')
  const key = request.toLowerCase().replace(/[.!?]+$/, '').replace(/\s+/g,' ').replace(/ please$/,'')
  if (simple.has(key)) return {kind:simple.get(key)}
  const name = key.match(/^(?:open|start|launch|show)(?: my| the)? (.+?)(?: folder)?$/)?.[1]
  if (applications.has(name)) return {kind:'app', name}
  if (folders.has(name)) return {kind:'folder', name}
  const note = request.match(/^(?:take a note|write a note|make a note|note down)[:,]?\s+(.+)$/i)
  if (note) return {kind:'note', value:note[1]}
  const search = request.match(/^(?:search (?:the web |google )?for|look up|google)\s+(.+)$/i)
  if (search) return {kind:'search', value:search[1]}
  if (/^(?:open|start|launch|show|close|run|delete|erase|remove|move|send|post|buy|pay|install|download|shut|restart|reboot|click|type|paste|change|turn|set|write a note|take a note|search)\b/i.test(key)) return {kind:'unsupported'}
  return {kind:'question'}
}

function speech(request, onReady=()=>{}, onPrepared=()=>{}) {
  const script = fs.readFileSync(path.join(__dirname,'yuri-speech.ps1'),'utf8').replace('__INPUT__',()=>fs.readFileSync(path.join(__dirname,'YuriInput.cs'),'utf8'))
  const child = spawn(path.join(system,'WindowsPowerShell','v1.0','powershell.exe'),
    ['-NoProfile','-NonInteractive','-Command',script],
    {windowsHide:true,stdio:['pipe','pipe','ignore']})
  let timeout, prepared=false
  function expire(ms){
    clearTimeout(timeout)
    timeout=setTimeout(()=>child.kill(),ms)
  }
  function begin(){
    if(!prepared || child.killed || child.exitCode!==null || !child.stdin.writable)return false
    prepared=false
    expire(24000)
    child.stdin.end('BEGIN\n')
    return true
  }
  const done = new Promise((resolve,reject)=>{
    if(request.mode!=='wake')expire(request.prepare ? 30000 : request.mode === 'listen' ? 24000 : request.mode==='guard' ? 155000 : 90000)
    let data = '', ready = false
    child.stdout.setEncoding('utf8')
    child.stdout.on('data',chunk=>{
      data+=chunk
      if(request.prepare && /^PREPARED\r?\n/.test(data)){
        data=data.replace(/^PREPARED\r?\n/,'')
        prepared=true
        onPrepared()
      }
      if (!ready && /READY\r?\n/.test(data)) {
        ready=true
        onReady()
      }
    })
    child.on('error', error=>{clearTimeout(timeout);reject(error)})
    child.on('close',code=>{
      clearTimeout(timeout)
      if (code !== 0) return reject(Error('Windows speech is unavailable'))
      try { resolve(JSON.parse(data.replace(/^READY\r?\n/,''))) }
      catch { reject(Error('No speech response')) }
    })
    child.stdin.on('error',()=>{})
    child.stdin.write(JSON.stringify(request)+'\n')
    if(!request.prepare && !['test','hold'].includes(request.mode))child.stdin.end()
  })
  return {done,begin,release:()=>child.stdin.end(), cancel:()=>child.kill()}
}

// Keep at most one short-lived recognizer between English turns in a live session.
// It has no input device until a matching follow-up is authorized by the listen handler.
function followUpSpeech(live, launch=speech, free=()=>require('node:os').freemem()){
  let next
  function clear(){
    const previous=next
    next=undefined
    previous?.task.cancel()
  }
  function capture(request,ready){
    if(request.mode!=='listen'||request.pcm||request.dictate||!live())return launch(request,ready)
    const key=JSON.stringify(request)
    const pending=next
    let task
    if(pending?.key===key && pending.prepared && pending.task.begin()){
      next=undefined
      pending.ready=ready
      task=pending.task
    }else{
      clear()
      task=launch(request,ready)
    }
    let cancelled=false
    void task.done.then(result=>{
      if(cancelled||!result.text||!live()||free()<256*1024**2)return
      clear()
      const entry={key,prepared:false}
      entry.task=launch({...request,prepare:true},()=>entry.ready?.(),()=>{entry.prepared=true})
      next=entry
      const forget=()=>{if(next===entry)next=undefined}
      void entry.task.done.then(forget,forget)
    }).catch(()=>{})
    return {...task,cancel:()=>{cancelled=true;task.cancel()}}
  }
  return {clear,capture}
}

function openProgram(file, args=[]) {
  return new Promise((resolve,reject)=>{
    const child=spawn(file,args,{stdio:'ignore',detached:true})
    child.once('error',reject)
    child.once('spawn',()=>{child.unref();resolve()})
  })
}

const wakeActions=commands.filter(x=>/^(?:open |what |tell |help$|light mode|dark mode|switch to (light|dark) mode)/.test(x))
function wakeResult(result, prefix='hey yuri') {
  if(result.error)return {error:result.error}
  if(result.grammar!=='commands'||!Number.isFinite(result.confidence)||result.confidence<0.76)return {}
  const phrase=result.text?.trim().toLowerCase()
  const command=phrase?.startsWith(prefix+' ')?phrase.slice(prefix.length+1):''
  if(command && wakeActions.includes(command))return {awake:true,command}
  return {awake:phrase===prefix,stop:['stop listening','stop yuri','stop task','cancel task'].includes(phrase)}
}

function attachYuri(win, url, engine, metrics) {
  if (process.platform !== 'win32') return
  const { app, shell, ipcMain } = require('electron')
  const dialog = require('./popup.cjs')
  let running, device='', watching, followUp
  const stopActive = () => { watching?.cancel(); watching=undefined; running?.cancel(); running = undefined }
  const stop = () => { stopActive(); followUp?.clear() }
  const channels=[]
  win.once('closed',()=>channels.forEach(ch=>ipcMain.removeHandler(ch)))
  function register(operation,fn) {
    const channel = 'yuri:' + operation
    ipcMain.handle(channel,async (event,arg)=>{
      if (event.sender !== win.webContents || event.senderFrame !== win.webContents.mainFrame ||
          new URL(event.senderFrame.url).origin !== url) throw Error('Invalid window')
      if(['run','task','execute'].includes(operation))metrics?.update('yuri')
      return fn(arg)
    })
    channels.push(channel)
  }
  require('./synth.cjs').renderer(win,register,app)
  const wakeModel=require('./engine.cjs').wakeOnInput(engine)
  register('draft-started',()=>{if(win.isFocused())return wakeModel()})
  register('engine-idle',()=>engine.idle)
  register('engine-ready',()=>engine.initialized)
  register('ocr',image=>{
    if(!win.isFocused())throw Error('Focus X1 Chat first.')
    return require('./ocr.cjs').readText(image)
  })
  require('./project.cjs').attach(register,win)
  require('./providers.cjs').attach(register,win,dialog,fetch,require('./api-session.cjs').vault(app,require('electron').safeStorage))
  require('./terminal.cjs').attach(register,win,dialog)
  win.once('closed',stop)
  app.once('before-quit',stop)
  let searching=false,searchId=0,cancelTool
  let stopDictation,cancelNapolean
  const stopAll=()=>{cancelNapolean?.();stopDictation?.();searchId++;cancelTool?.();stop()}
  const session=require('./yuri-session.cjs').connect(win,register,stopAll,{
    engine,speech:req=>speech({...req,device}),launch:async name=>{
      if(!['Calculator','Notepad'].includes(name))throw Error('Choose a supported app.')
      await openProgram(applications.get(name.toLowerCase())[0])
    }
  })
  const browserTasks=require('./web-ipc.cjs').attachWeb({win,register,session,engine,app,dialog})
  cancelNapolean=require('./napolean.cjs').attach({register,win,app,shell,session,browserTasks,engine,voice:()=>session.live()||session.background(),
    confirm:async(detail,signal)=>{
      if(signal.aborted||win.isDestroyed())return false
      if(session.background())session.restore()
      const answer=await dialog.showMessageBox(win,{type:'question',title:'X1 Chat · Napolean',
        message:'Allow this task?',detail,buttons:['Cancel','Allow once'],cancelId:0,defaultId:0})
      return answer.response===1&&!signal.aborted
    },launch:async name=>{
    if(!applications.has(name))return false
    await openProgram(applications.get(name)[0])
    return true
  }})
  require('./model-library.cjs').attachModels({register,win,app,root:app.isPackaged?process.resourcesPath:path.join(__dirname,'..'),
    engine,active:()=>engine.id,switchTo:(model,dir)=>engine.switchTo(model,dir)})
  followUp=followUpSpeech(()=>session.live())
  const capture=require('./multilingual.cjs').attach({app,win,register,speech:followUp.capture})
  stopDictation=require('./dictation.cjs').attach({win,register,
    available:()=>!running&&!watching&&!session.live()&&!session.background()&&!session.handsFree(),
    capture:ready=>capture({mode:'listen',device,dictate:true,commands:[]},ready)})
  cancelTool=require('./connections.cjs').attach({win,register,session,app,dialog,safeStorage:require('electron').safeStorage})
  register('stop',()=>session.stop(false,true))
  async function voice(request) {
    stopDictation()
    stopActive()
    const task = capture({...request,device:request.mode==='speak'?'':device},()=>{
      if (running === task && !win.isDestroyed()) win.webContents.send('yuri:ready')
    })
    running=task
    try {
      const result=await task.done
      return running===task?result:{error:'Voice request cancelled.'}
    }
    finally { if (running===task) running=undefined }
  }
  register('devices',async()=>speech({mode:'devices'}).done)
  register('device',name=>{if(typeof name==='string'&&name.length<120)device=name})
  register('meter',async()=>{
    if(!win.isFocused()||session.live()||running)throw Error('Pause voice first')
    return voice({mode:'test'})
  })
  register('release',()=>running?.release())
  register('hold',async()=>{
    if(!win.isFocused()||session.live())return {error:'Pause voice first.'}
    try{return await voice({mode:'hold',commands})}catch{return {error:'Check microphone permissions.'}}
  })
  register('barge',async value=>{
    watching?.cancel();watching=undefined
    if(value!==true||!session.live())return false
    const guard=speech({mode:'guard',commands:['wait','stop speaking','pause Yuri','hold on','one moment','let me speak'],device})
    watching=guard
    try{const res=await guard.done;return watching===guard&&res.grammar==='commands'&&res.confidence>=0.72}
    catch{return false}finally{if(watching===guard)watching=undefined}
  })
  register('performance',async ({mode,idle})=>{
    if(!win.isFocused()||!['Quiet','Balanced','Fast'].includes(mode)||![1,0,5,15,30].includes(idle))return false
    await fs.promises.writeFile(path.join(app.getPath('userData'),'performance.json'),JSON.stringify({mode,idle}))
    engine.idle=idle
    return true
  })
  register('verify',async()=>{
    if(!win.isFocused())throw Error('Focus X1 Chat')
    const root=app.isPackaged?process.resourcesPath:path.join(__dirname,'..')
    if(engine.id && engine.id!==require('./model-library.cjs').starter.id){
      const spec=require('./model-library.cjs').catalog.find(m=>m.id===engine.id).files[0]
      return require('./release.cjs').validFile(path.join(app.getPath('userData'),'models',spec.name),spec)
    }
    const hashes=['b1eef814337586e85f496eb53e86ddc2b151ee6a83249e95a66efb9585c70f42','ba56bf5580a809a43df5b1c01d641ed393fd3060754deb4083cac13d825cee20']
    for(const [i,suffix] of ['Q4_K_M.gguf','mmproj-Q8_0.gguf'].entries()){
      const hash=await require('./release.cjs').fileHash(path.join(root,'model','Qwen3.5-0.8B-Heretic-Uncensored.'+suffix))
      if(hash!==hashes[i])return false
    }
    return true
  })
  register('wake',async value=>{
    if(!session.live()||session.handsFree())return {error:'Start Hey Yuri first.'}
    try {
      const prefix=typeof value==='string'&&/^[a-z]{2,12} [a-z]{2,12}$/i.test(value)&&!/^stop /i.test(value)?value.toLowerCase():'hey yuri'
      const result=await voice({mode:'wake',commands:[prefix,'stop listening','stop yuri','cancel task','stop task',...wakeActions.map(action=>prefix+' '+action)]})
      return wakeResult(result,prefix)
    }catch{return {error:'Check your microphone and Windows speech permissions, or type your request.'}}
  })
  register('dictate',async()=>{
    if(!win.isFocused()||session.live()||running)return {error:'Pause Yuri before dictating.'}
    const result=await voice({mode:'listen',commands:[] ,dictate:true})
    return {text:result.text,error:result.error}
  })
  register('listen',async ()=>{
    if (!win.isFocused() && !session.live()) return {error:'Focus X1 Chat to listen.'}
    try {
      metrics?.update('yuri')
        const result=await voice({mode:'listen',commands:commands.concat(session.labels())})
      if (result.error || result.silence) return result
      const confidence=Number(result.confidence)
      return {text:result.text, review:!Number.isFinite(confidence) || confidence < (result.grammar === 'commands' ? 0.55 : 0.78) ||
        (result.grammar !== 'commands' && !session.handsFree() && plan(result.text).kind !== 'question')}
    } catch { return {error:'Check your microphone and Windows speech permissions, or type your request.'} }
  })
  register('speak',async arg=>{
    const {text,name,rate}=typeof arg==='string'?{text:arg}:arg
    if (typeof text !== 'string' || !text.trim()) return false
    try { await voice({mode:'speak',text:text.slice(0,650),name:typeof name==='string'?name.slice(0,100):'',rate:Math.max(-5,Math.min(6,Number(rate)||0))}); return true } catch { return false }
  })
  register('cancel-research',()=>{searchId++})
  async function online(text,fromChat){
    const {parse,research}=require('./research.cjs')
    if(!parse(text))return
    if(searching||(!win.isFocused()&&(fromChat||!session.background()&&!session.live())))return {reply:'Focus X1 Chat and wait for any active search.'}
    if(session.background())session.restore()
    const epoch=session.generation(),tag=++searchId
    searching=true
    const browsers=require('./browsers.cjs')
    let selected
    try{
      return await research(text,{
        current:()=>!win.isDestroyed()&&tag===searchId&&(fromChat||epoch===session.generation()),
        dir:app.getPath('downloads'),open:url=>browsers.launch(selected,url),
        ask:(messages,signal)=>require('./yuri-tasks.cjs').infer(engine,messages,signal),
        authorize:async request=>{
          selected=await browsers.choose(win,dialog,request)
          return !!selected
        }
      })
    }catch(error){
      const message=error?.message||''
      return {reply:/^(Could not find |Install Firefox)/.test(message)?message:'Could not open the selected browser.'}
    }finally{searching=false}
  }
  register('research',text=>online(text,true))
  register('run',async text=>{
    if (!win.isFocused() && !session.live() && !session.background()) return {reply:'Return to X1 Chat and try again.'}
    const epoch=session.generation()
    if(plan(text).kind==='practice'){
      const root=app.isPackaged?path.join(process.resourcesPath,'engine'):path.resolve(__dirname,'../runtime/win-x64')
      try{await openProgram(path.join(root,'YuriPractice.exe'));return {reply:'Choose Hands-free tasks and select Practice A, then Practice B. Say copy Message from app one to Message in app two.'}}
      catch{return {reply:'Practice pads are unavailable. Update the Windows app.'}}
    }
    const web=await online(text,false)
    if(web)return web
    const action=plan(text)
    const {kind,name,value}=action
    try {
      if (kind==='app') {
        const [file,title]=applications.get(name)
        await openProgram(file)
        return {reply:'Opening '+title+'.'}
      }
      if (kind==='folder') {
        const error=await shell.openPath(app.getPath(folders.get(name)))
        if (error) throw Error('Unavailable folder')
        return {reply:'Opening your '+name+' folder.'}
      }
      if (kind==='settings') {
        await shell.openExternal('ms-settings:')
        return {reply:'Opening Windows Settings.'}
      }
      if (kind==='time') return {reply:'It’s '+new Date().toLocaleTimeString('en',{hour:'numeric',minute:'2-digit'})+'.'}
      if (kind==='date') return {reply:new Date().toLocaleDateString('en',{dateStyle:'full'})}
      if (kind==='dark'||kind==='light') return {theme:kind,reply:'Switching to '+kind+' mode.'}
      if (kind==='search') return {reply:'Try a shorter Google search with Firefox, Brave or Chrome.'}
      if (kind==='note') {
        if(session.background())session.restore()
        const answer = await dialog.showMessageBox(win,{
          title:'Yuri',type:'question',buttons:['Cancel','Save note'],cancelId:0,defaultId:0,
          message:'Save a new text file in Documents and open it in Notepad?',
          detail:value,
        })
        if (epoch!==session.generation() || answer.response!==1) return {reply:'Cancelled.'}
        const dest=path.join(app.getPath('documents'),'Yuri note '+randomUUID().slice(0,8)+'.txt')
        await fs.promises.writeFile(dest,value+'\r\n',{flag:'wx'})
        try { await openProgram(applications.get('notepad')[0],[dest]) }
        catch { return {reply:'Saved the note in Documents. I couldn’t open Notepad.'} }
        return {reply:'Saved a new note in Documents.'}
      }
      if (kind==='stop') return {reply:'Stopped.'}
      if (kind==='screen') return {screen:true}
      if (kind==='question') return {question:true}
      if (kind==='help') return {reply:'Choose Hands-free tasks to work across apps. Try copy Message from app one to Message in app two. I can also open apps and folders, take notes, search, or answer questions.'}
      return {reply:'I can’t perform that action yet. Say “help” to hear my commands.'}
    } catch { return {reply:'I couldn’t complete that action. Check whether the app or folder is available.'} }
  })
  return session
}
module.exports={attachYuri,plan,commands,speech,wakeResult,followUpSpeech}
