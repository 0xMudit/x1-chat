// MiniLM runs in the packaged CPU worker. Only the pinned weights are downloaded.
const path=require('node:path')
const {spawn}=require('node:child_process')
const {randomBytes}=require('node:crypto')
const {setTimeout:delay}=require('node:timers/promises')
const {validFile}=require('./release.cjs')
const pack={repo:'second-state/All-MiniLM-L6-v2-Embedding-GGUF',revision:'544f204f2eaa2d71361ffc74d6df7170285b286a',files:[{name:'all-MiniLM-L6-v2-Q8_0.gguf',bytes:25008064,sha256:'263215c3cadd6e16740741a7624ab4cbb6c8e777688bd5331ecfbf5681c2f8ed'}]}
const spec=pack.files[0]
function normalized(row){
 if(!Array.isArray(row)||row.length!==384||!row.every(Number.isFinite))throw Error('Invalid search embedding.')
 const n=Math.hypot(...row)
 if(!(n>0))throw Error('Empty search embedding.')
 return Float32Array.from(row,v=>v/n)
}
function similarity(a,b){
 let sum=0
 for(let i=0;i<a.length;i++)sum+=a[i]*b[i]
 return sum
}
function slices(file,text){
 const rows=[]
 let line=1,block='',start=1
 for(const raw of text.split('\n')){
   const part=raw.slice(0,340).replace(/([a-z])([A-Z])/g,'$1 $2').replace(/[_-]+/g,' ').trim()
   if(block.length+part.length>460||line-start>=23){
     if(block)rows.push({line:start,text:file.slice(-90)+' '+block})
     block='';start=line
   }
   if(part)block+=' '+part
   line++
 }
 if(block)rows.push({line:start,text:file.slice(-90)+' '+block})
 // Keep search predictable on low-memory machines and sample the end of long files too.
 return rows.length<=6?rows:Array.from({length:6},(_,i)=>rows[Math.round(i*(rows.length-1)/5)])
}
async function open(runtime,dir,signal,install=false){
 const file=path.join(dir,spec.name)
 if(!await validFile(file,spec)){
   if(!install)throw Error('Set up semantic search first.')
   await require('./model-library.cjs').download(dir,pack,{signal})
 }
 signal.throwIfAborted()
 const key=randomBytes(32).toString('hex')
 const child=spawn(path.join(runtime,'llama-server.exe'),['--model',file,'--embedding','--pooling','mean',
  '--threads','2','--threads-batch','2','--parallel','1','--ctx-size','512','--batch-size','512','--ubatch-size','512',
  '--host','127.0.0.1','--port','0','--offline','--no-webui','--no-warmup','--api-key',key],
  {cwd:runtime,windowsHide:true,stdio:['ignore','ignore','pipe']})
 let url,failed=false,log=''
 const close=()=>{signal.removeEventListener('abort',close);if(child.exitCode===null)child.kill()}
 signal.addEventListener('abort',close,{once:true})
 child.once('error',()=>{failed=true})
 child.stderr.on('data',b=>{
   log=(log+b).slice(-2000)
   const m=/listening on http:\/\/(?:localhost|127\.0\.0\.1):(\d+)\r?\n/.exec(log)
   if(!url&&m&&+m[1])url='http://127.0.0.1:'+m[1]
 })
 try{
   for(let i=0;i<300&&!url&&!failed&&child.exitCode===null;i++)await delay(75,undefined,{signal})
   if(!url||failed)throw Error('Local semantic search could not start.')
   return {close,async embed(input){
     signal.throwIfAborted()
     if(failed||child.exitCode!==null)throw Error('Local search stopped.')
     const res=await fetch(url+'/v1/embeddings',{method:'POST',redirect:'error',
       signal:AbortSignal.any([signal,AbortSignal.timeout(30000)]),
       headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
       body:JSON.stringify({input:input.map(t=>Buffer.from(t).subarray(0,420).toString()),encoding_format:'float'})})
     if(!res.ok)throw Error('Local embedding failed ('+res.status+').')
     const {data}=await res.json()
     if(!Array.isArray(data)||data.length!==input.length)throw Error('Incomplete semantic index.')
     return data.sort((a,b)=>a.index-b.index).map(r=>normalized(r.embedding))
   }}
 }catch(e){close();throw e}
}
module.exports={pack,open,similarity,slices}
