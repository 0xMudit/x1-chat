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
  ['what time is it','time'], ['tell me the time','time'], ['what is the time','time'],
  ['what is the date','date'], ['what day is it','date'], ['today’s date','date'],
  ['open settings','settings'],['open windows settings','settings'],
  ['dark mode','dark'],['light mode','light'],['switch to light mode','light'],['switch to dark mode','dark'],
  ['help','help'],['what can you do','help'],['stop','stop'],['cancel','stop'], ['stop listening','stop'], ['stop yuri','stop'],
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

function speech(request, onReady=()=>{}) {
  const script = fs.readFileSync(path.join(__dirname,'yuri-speech.ps1'),'utf8')
  const child = spawn(path.join(system,'WindowsPowerShell','v1.0','powershell.exe'),
    ['-NoProfile','-NonInteractive','-Command',script],
    {windowsHide:true,stdio:['pipe','pipe','ignore']})
  const done = new Promise((resolve,reject)=>{
    const timeout = request.mode==='wake' ? undefined : setTimeout(()=>child.kill(),request.mode === 'listen' ? 24000 : request.mode==='guard' ? 155000 : 90000)
    let data = '', ready = false
    child.stdout.setEncoding('utf8')
    child.stdout.on('data',chunk=>{
      data+=chunk
      if (!ready && /READY\r?\n/.test(data)) {
        ready=true
        onReady()
      }
    })
    child.on('error', reject)
    child.on('close',code=>{
      clearTimeout(timeout)
      if (code !== 0) return reject(Error('Windows speech is unavailable'))
      try { resolve(JSON.parse(data.replace(/^READY\r?\n/,''))) }
      catch { reject(Error('No speech response')) }
    })
    child.stdin.on('error',()=>{})
    child.stdin.end(JSON.stringify(request))
  })
  return {done, cancel:()=>child.kill()}
}

function openProgram(file, args=[]) {
  return new Promise((resolve,reject)=>{
    const child=spawn(file,args,{stdio:'ignore',detached:true})
    child.once('error',reject)
    child.once('spawn',()=>{child.unref();resolve()})
  })
}

function wakeResult(result) {
  if(result.error)return {error:result.error}
  if(result.grammar!=='commands'||!Number.isFinite(result.confidence)||result.confidence<0.76)return {}
  const phrase=result.text?.trim().toLowerCase()
  return {awake:phrase==='hey yuri',stop:phrase==='stop listening'||phrase==='stop yuri'}
}

function attachYuri(win, url, engine) {
  if (process.platform !== 'win32') return
  const { app, shell, ipcMain, dialog } = require('electron')
  let running
  const stop = () => { running?.cancel(); running = undefined }
  function register(operation,fn) {
    const channel = 'yuri:' + operation
    ipcMain.handle(channel,async (event,arg)=>{
      if (event.sender !== win.webContents || event.senderFrame !== win.webContents.mainFrame ||
          new URL(event.senderFrame.url).origin !== url) throw Error('Invalid window')
      return fn(arg)
    })
    win.once('closed',()=>ipcMain.removeHandler(channel))
  }
  win.once('closed',stop)
  app.once('before-quit',stop)
  const session=require('./yuri-session.cjs').connect(win,register,stop,{
    engine,speech,launch:async name=>{
      if(!['Calculator','Notepad'].includes(name))throw Error('Choose a supported app.')
      await openProgram(applications.get(name.toLowerCase())[0])
    }
  })
  register('stop',()=>session.stop(false,true))
  async function voice(request) {
    stop()
    const task = speech(request,()=>{
      if (running === task && !win.isDestroyed()) win.webContents.send('yuri:ready')
    })
    running=task
    try { return await task.done }
    finally { if (running===task) running=undefined }
  }
  register('wake',async()=>{
    if(!session.live()||session.handsFree())return {error:'Start Hey Yuri first.'}
    try {
      const result=await voice({mode:'wake',commands:['hey yuri','stop listening','stop yuri']})
      return wakeResult(result)
    }catch{return {error:'Check your microphone and Windows speech permissions, or type your request.'}}
  })
  register('listen',async ()=>{
    if (!win.isFocused() && !session.live()) return {error:'Focus X1 Chat to listen.'}
    try {
      const result=await voice({mode:'listen',commands:commands.concat(session.labels())})
      if (result.error || result.silence) return result
      const confidence=Number(result.confidence)
      return {text:result.text, review:!Number.isFinite(confidence) || confidence < (result.grammar === 'commands' ? 0.55 : 0.78) ||
        (result.grammar !== 'commands' && !session.handsFree() && plan(result.text).kind !== 'question')}
    } catch { return {error:'Check your microphone and Windows speech permissions, or type your request.'} }
  })
  register('speak',async text=>{
    if (typeof text !== 'string' || !text.trim()) return false
    try { await voice({mode:'speak',text:text.slice(0,650)}); return true } catch { return false }
  })
  register('run',async text=>{
    if (!win.isFocused() && !session.live() && !session.background()) return {reply:'Return to X1 Chat and try again.'}
    const epoch=session.generation()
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
      if (kind==='search'||kind==='note') {
        if(session.background())session.restore()
        const search = kind==='search'
        const answer = await dialog.showMessageBox(win,{
          title:'Yuri',type:'question',buttons:['Cancel',search?'Search':'Save note'],cancelId:0,defaultId:0,
          message:search?'Send this search to Google in your browser?':'Save a new text file in Documents and open it in Notepad?',
          detail:value,
        })
        if (epoch!==session.generation() || answer.response!==1) return {reply:'Cancelled.'}
        if (search) {
          await shell.openExternal('https://www.google.com/search?q='+encodeURIComponent(value))
          return {reply:'Opening search results.'}
        }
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
module.exports={attachYuri,plan,commands,speech,wakeResult}
