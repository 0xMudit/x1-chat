const path = require('node:path')
const fs = require('node:fs')
const {execFile} = require('node:child_process')

function devices(text) {
  return text.split(/\r?\n/).flatMap(line => {
    const match = line.match(/^\s*(Vulkan\d+):\s*(.+?)\s+\((\d+) MiB, (\d+) MiB free\)/)
    return match ? [{id:match[1],name:match[2],total:+match[3],free:+match[4]}] : []
  }).sort((a,b)=>b.free-a.free)
}

// This Vega driver enumerates normally but aborts on the first queue submit.
// Match the driver as well as the adapter so upgrades are picked up on relaunch.
const vega = /\bRadeon(?:\(TM\))? Vega 8 Graphics\b/i
function compatibility(list, controllers) {
  return list.map(d => vega.test(d.name) && controllers.some(c =>
    vega.test(c.Name) && c.DriverVersion==='27.20.11044.5003')
    ? {...d,blocked:'Vulkan is unavailable with Radeon Vega 8 driver 27.20.11044.5003. Use CPU or update the driver and restart X1.'}
    : d)
}

async function probe(runtime) {
  const cwd=path.join(runtime,'vulkan')
  if (!fs.existsSync(path.join(cwd,'ggml-vulkan.dll'))) return Promise.resolve([])
  const list=await new Promise(resolve=>execFile(path.join(cwd,'llama-server.exe'),['--list-devices'],
    {cwd,timeout:12000,windowsHide:true},(error,out,err)=>resolve(error?[]:devices(out+'\n'+err))))
  if(process.platform!=='win32'||!list.some(d=>vega.test(d.name)))return list
  const shell=path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe')
  const controllers=await new Promise(resolve=>execFile(shell,['-NoProfile','-NonInteractive','-Command',
    'Get-CimInstance Win32_VideoController | Select-Object Name,DriverVersion | ConvertTo-Json -Compress'],
    {windowsHide:true,timeout:5000},(error,out)=>{
      try{resolve(error?[]:[].concat(JSON.parse(out)).filter(Boolean))}catch{resolve([])}
    }))
  return compatibility(list,controllers)
}

function choose(devices,mode,bytes) {
  if (mode==='cpu') return
  const gpu = devices.find(d=>!d.blocked&&(mode==='auto'||d.id===mode))
  if(!gpu || gpu.free<1024 || (mode==='auto' && gpu.free*1048576<bytes+768*1048576))return
  return gpu.id
}

async function measure(engine) {
  const start=Date.now()
  const res=await fetch(engine.url+'/completion',{
    method:'POST',signal:AbortSignal.timeout(45000),
    headers:{'Content-Type':'application/json',Authorization:'Bearer '+engine.key},
    body:JSON.stringify({prompt:'Continue the sequence: 1, 2, 3, 4,',n_predict:12,temperature:0,cache_prompt:false,ignore_eos:true})
  })
  if(!res.ok)throw Error('Speed test failed')
  const data=await res.json()
  const speed=data.timings?.predicted_per_second
  if(!Number.isFinite(speed)||speed<=0||!data.tokens_predicted)throw Error('No speed result')
  return {speed:Math.round(speed*10)/10,ms:Date.now()-start,backend:engine.backend,model:engine.id}
}
// A driver may enumerate successfully and still fail on its first allocation or dispatch.
async function start({launch,device,stop,closing,failed,benchmark=measure}) {
  for(const target of device?[device,undefined]:[undefined]){
    if(closing())throw Error('Closing')
    const worker=launch(target)
    try{
      await worker.ready()
      if(target)worker.sample=await benchmark(worker)
      if(worker.child.exitCode!=null||closing())throw Error('Engine stopped')
      worker.sample??=null
      return worker
    }catch(e){
      await stop(worker.child)
      if(!target||closing())throw e
      failed()
    }
  }
}
module.exports={compatibility,probe,choose,measure,devices,start}
