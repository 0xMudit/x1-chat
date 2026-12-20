const path = require('node:path')
const fs = require('node:fs')
const {execFile} = require('node:child_process')

function devices(text) {
  return text.split(/\r?\n/).flatMap(line => {
    const match = line.match(/^\s*(Vulkan\d+):\s*(.+?)\s+\((\d+) MiB, (\d+) MiB free\)/)
    return match ? [{id:match[1],name:match[2],total:+match[3],free:+match[4]}] : []
  }).sort((a,b)=>b.free-a.free)
}

function probe(runtime) {
  const cwd=path.join(runtime,'vulkan')
  if (!fs.existsSync(path.join(cwd,'ggml-vulkan.dll'))) return Promise.resolve([])
  return new Promise(resolve=>execFile(path.join(cwd,'llama-server.exe'),['--list-devices'],
    {cwd,timeout:12000,windowsHide:true},(error,out,err)=>resolve(error?[]:devices(out+'\n'+err))))
}

function choose(devices,mode,bytes) {
  if (mode==='cpu') return
  const gpu = devices.find(d=>mode==='auto'||d.id===mode)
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
module.exports={probe,choose,measure,devices,start}
