// Runs isolated workers sequentially against the installed model, without using a chat or changing preferences.
const {join}=require('node:path')
const {once}=require('node:events')
const {createServer}=require('node:net')
const {launchEngine}=require('../desktop/engine.cjs')
const {probe,measure,start:startEngine}=require('../desktop/acceleration.cjs')
const {evaluate}=require('../desktop/model-library.cjs')
const os=require('node:os'),assert=require('node:assert/strict')
const GiB=1024**3
async function port(){
 const socket=createServer()
 socket.listen(0,'127.0.0.1')
 await once(socket,'listening')
 const number=socket.address().port
 await new Promise(resolve=>socket.close(resolve))
 return number
}
async function main(){
 for(const [ram,cores] of [[4,2],[8,4],[12,8],[16,12],[32,16],[64,24]]){
  const {recommended,rows}=evaluate({total:ram*GiB,free:(ram-2)*GiB,disk:100*GiB,cores})
  assert(rows.filter(r=>r.ram>ram).every(r=>r.reason))
  assert(!rows.find(r=>r.id===recommended).reason)
  console.log('Simulated',ram,'GiB',cores,'cores',recommended)
 }
 if(process.platform!=='win32')return
 const root=join(process.env.LOCALAPPDATA,'Programs','x1-chat','resources')
 const runtime=join(root,'engine')
 const devices=await probe(runtime)
 console.log(os.cpus()[0].model,'RAM MiB',Math.round(os.totalmem()/1048576),devices)
 const modes=[{mode:'Quiet'},{mode:'Fast'},...devices.filter(d=>!d.blocked&&d.free>=1024).map(({id})=>({device:id}))]
 for(const mode of modes){
  const start=Date.now()
  const listen=await port()
  let engine,offload=false,fallback=false
  async function stop(child){
   if(child.exitCode===null&&child.signalCode===null&&child.pid){
    const done=once(child,'close');child.kill();await done
   }
  }
  try{
   engine=await startEngine({device:mode.device,closing:()=>false,stop,
    failed:()=>{fallback=true},
    launch:device=>{
     const worker=launchEngine(root,runtime,listen,{...mode,device})
     worker.child.stderr.on('data',b=>{if(/offloaded [1-9]\d*\//.test(b.toString()))offload=true})
     return worker
    }})
   const startup=Date.now()-start
   const a=await measure(engine),b=await measure(engine)
   console.log(mode,'ready ms',startup,'warmup',a,'second',b,'GPU offload confirmed',offload)
   if(fallback){assert.equal(engine.backend,'CPU');console.log('GPU failed. Automatic CPU fallback verified.')}
   else if(mode.device)assert(offload,'GPU layers not confirmed')
  }catch(e){console.error('Failed',mode,String(e.message).slice(-250));process.exitCode=1}
  finally{
   if(engine)await stop(engine.child)
  }
 }
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
