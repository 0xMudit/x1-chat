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
  let received=''
  child.stdout.on('data',chunk=>{
    if(closed)return
    received+=chunk
    if(/visible\r?\n/.test(received)){
      clearTimeout(timer)
      visible()
    }
  })
  child.once('exit',code=>{
    if(closed)return
    if(code!==2)return fail()
    closed=true
    clearTimeout(timer)
    cancel()
  })
  return {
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

module.exports={initialModel,nativeLoader}
