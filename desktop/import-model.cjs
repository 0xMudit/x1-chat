const fs=require('node:fs/promises')
const {constants}=require('node:fs')
const path=require('node:path')
const {randomUUID}=require('node:crypto')
const {fileHash}=require('./release.cjs')
const GiB=1024**3

async function describe(file,sha256){
 const stat=await fs.lstat(file)
 if(!stat.isFile()||stat.nlink!==1||stat.size<1048576||stat.size>64*GiB)throw Error('Choose a single GGUF model between 1 MB and 64 GB.')
 const head=Buffer.alloc(24)
 const handle=await fs.open(file,'r')
 try{await handle.read(head,0,24,0)}finally{await handle.close()}
 if(head.toString('latin1',0,4)!=='GGUF'||![2,3].includes(head.readUInt32LE(4))||!head.readBigUInt64LE(8)||!head.readBigUInt64LE(16))throw Error('Invalid GGUF header.')
 return {id:'Local-'+sha256.slice(0,12),repo:'Imported GGUF',ram:Math.max(4,Math.ceil(stat.size/GiB+2)),local:true,files:[{name:'local-'+sha256+'.gguf',sha256,bytes:stat.size}]}
}

async function discover(dir,catalog){
 for(const name of await fs.readdir(dir).catch(()=>[])){
   const match=/^local-([a-f0-9]{64})\.gguf$/.exec(name)
   if(!match)continue
   const item=await describe(path.join(dir,name),match[1]).catch(()=>null)
   if(item&&!catalog.some(c=>c.id===item.id))catalog.push(item)
 }
}

async function importModel(dir,file,catalog){
 if(!/\.gguf$/i.test(file))throw Error('Choose a GGUF file.')
 const info=await describe(file,'')
 await fs.mkdir(dir,{recursive:true})
 const disk=await fs.statfs(dir)
 if(disk.bavail*disk.bsize<info.files[0].bytes+GiB)throw Error('Free up disk space before importing this model.')
 const temp=path.join(dir,randomUUID()+'.copy')
 try{
   await fs.copyFile(file,temp,constants.COPYFILE_EXCL)
   const item=await describe(temp,await fileHash(temp))
   if(catalog.some(c=>c.id===item.id))return
   await fs.rename(temp,path.join(dir,item.files[0].name))
   catalog.push(item)
 }finally{await fs.unlink(temp).catch(()=>{})}
}
module.exports={describe,discover,importModel}
