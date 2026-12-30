const fs=require('node:fs/promises')
const path=require('node:path')
const {randomUUID}=require('node:crypto')
const {fileHash}=require('./release.cjs')
const models=[
 ['Qwen3.5-0.8B-Heretic-Uncensored.Q4_K_M.gguf','b1eef814337586e85f496eb53e86ddc2b151ee6a83249e95a66efb9585c70f42'],
 ['Qwen3.5-0.8B-Heretic-Uncensored.mmproj-Q8_0.gguf','ba56bf5580a809a43df5b1c01d641ed393fd3060754deb4083cac13d825cee20']]
async function repair(dir,source){
 await fs.mkdir(dir,{recursive:true})
 for(const [file,hash] of models){
  const dest=path.join(dir,file)
  if(await fileHash(dest).catch(()=>null)===hash)continue
  const tmp=dest+'.'+randomUUID()
  try{
   await fs.copyFile(path.join(source,file),tmp,1)
   if(await fileHash(tmp)!==hash)throw Error('Incorrect model file')
   await fs.rename(tmp,dest)
  }finally{await fs.unlink(tmp).catch(()=>{})}
 }
}
function flags(settings,cores=require('node:os').availableParallelism()){
 const args=[]
 if(settings.mode==='Quiet'||settings.mode==='Fast'){
   const n=String(settings.mode==='Quiet'?Math.max(1,Math.floor(cores/4)):Math.max(1,cores-1))
   args.push('--threads',n,'--threads-batch',n)
 }
 const minutes=settings.idle===1?(require('node:os').freemem()<3*1024**3?2:10):settings.idle
 if([1,5,15,30].includes(settings.idle))args.push('--sleep-idle-seconds',String(minutes*60))
 return args
}
function idleMode(value,total=require('node:os').totalmem()){
 if([0,1,5,15,30].includes(value))return value
 return total<=8*1024**3?1:0
}
module.exports={repair,flags,models,idleMode}
