const path = require('node:path')
const {spawn} = require('node:child_process')

// Do not start the default model and immediately unload it for a saved selection.
async function initialModel({starter, saved, storage, free, validFile}){
  if (!saved || saved===starter || free<=saved.files[0].bytes+1.5*1024**3) return starter
  try {
    for(const file of saved.files){
      if(!await validFile(path.join(storage,file.name),file)) return starter
    }
    return saved
  } catch { return starter }
}

function nativeLoader({runtime, version = "", cancel, fallback, visible, launch=spawn}){
  let closed=false, timer, child
  const fail=()=>{
    if(closed)return
    closed=true
    clearTimeout(timer)
    child?.stdin?.destroy()
    if(child?.pid && child.exitCode===null)child.kill()
    fallback()
  }
  try{
    child=launch(path.join(runtime,'X1Loader.exe'),[version],{
      cwd:runtime, windowsHide:true, stdio:['pipe','pipe','ignore']
    })
  }catch{fail();return}
  timer=setTimeout(fail,6000)
  child.once('error',fail)
  child.stdin.on('error',fail)
  child.stdout.on('error',fail)
  let deliver
  const draft=new Promise(resolve=>{deliver=resolve})
  let received='', shown=false, claimed=false
  child.stdout.setEncoding('utf8')
  child.stdout.on('data',chunk=>{
    if(received.length>16384)return
    received+=chunk
    if(!shown && !closed && /^visible\r?\n/.test(received)){
      shown=true
      clearTimeout(timer)
      visible()
    }
  })
  // Stdout may finish after exit. Handle fragmented Unicode without logging the draft.
  child.once('close',()=>{
    const text=received.match(/\ndraft:([^\r\n]*)\r?\n/)?.[1]||''
    received=''
    deliver(text.slice(0,4096))
  })
  child.once('exit',code=>{
    if(closed)return
    if(code!==2)return fail()
    closed=true
    clearTimeout(timer)
    cancel()
  })
  return {
    takeDraft(){
      if(claimed)return ''
      claimed=true
      return draft
    },
    update(label, fraction){
      if(closed)return
      const value=Number.isFinite(fraction)?Math.floor(fraction*100):''
      child.stdin.write(value+':'+label.replace(/[\r\n]/g,' ')+'\n')
    },
    focus(){if(!closed)child.stdin.write('focus\n')},
    close(){
      if(closed)return
      closed=true
      clearTimeout(timer)
      child.stdin.end()
      setTimeout(()=>{if(child.exitCode===null)child.kill()},2000).unref()
    }
  }
}

// Preserve a single engine reference for every IPC handler, including during GPU fallback.
// The first download and installer smoke tests still need the loader until boot finishes.
async function openWorkspace({engine, initialize, open, early, offline, closing}){
  let failure
  engine.initialized=initialize().then(()=>!closing(),error=>{
    failure=error
    return false
  })
  if(!early && !await engine.initialized){
    if(!closing())throw failure
    return
  }
  if(closing())return
  await open()
  if(!await engine.initialized && !closing())await offline(failure)
}

module.exports={initialModel,nativeLoader,openWorkspace}
