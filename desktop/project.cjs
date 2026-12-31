const path=require('node:path')
const fs=require('node:fs/promises')
const crypto=require('node:crypto')
const semantic=require('./semantic.cjs')
const blocked=/^(?:\.|node_modules$|dist(?:-electron)?$|build$|target$|vendor$|coverage$|runtime$|desktop-server$|secrets?$|credentials?$|__pycache__$|venv$)/i
const allowed=/\.(?:[cm]?[jt]sx?|py|rb|rs|c|cpp|cc|h|hpp|cs|go|swift|kt|java|html?|css|scss|less|vue|svelte|mdx?|txt|csv|jsonl|ndjson|sql|xml|yaml|yml|json|toml|php|dart|lua|r|scala|sh|ps1)$/i
const sensitive=/(?:^|[-_.])(?:id_rsa|secrets?|credentials?|passwords?|keys?|tokens?|private|service[-_]?account|auth|env)(?:$|[-_.])/i
const digest=bytes=>crypto.createHash('sha256').update(bytes).digest('hex')
async function project(root,storage,vault,encoder){
 let vectorCache=new Map(),operation
 async function withEncoder(fn,install=false){
   if(operation)throw Error('Finish or stop the current search first.')
   const control=operation=new AbortController()
   let worker
   try{
     worker=await encoder(control.signal,install)
     return await fn(worker,control.signal)
   }finally{worker?.close();operation=undefined}
 }
 function cancel(){generation++;operation?.abort()}
 async function embedIndex(progress=()=>{}){
   const rows=index,epoch=generation
   if(!rows.length)throw Error('Index the folder first.')
   const updated=new Map(),pending=[]
   for(const row of rows){
     const known=vectorCache.get(row.file)
     if(known?.hash===row.hash)updated.set(row.file,known)
     else pending.push(row)
   }
   progress(updated.size,rows.length)
   if(pending.length)await withEncoder(async(worker,signal)=>{
     for(const row of pending){
       signal.throwIfAborted()
       const doc=await inspect(row.file)
       if(doc.hash!==row.hash)throw Error('File changed. Refresh the index.')
       const blocks=semantic.slices(row.file,doc.text)
       const vectors=blocks.length?await worker.embed(blocks.map(b=>b.text)):[]
       updated.set(row.file,{hash:row.hash,parts:blocks.map((b,i)=>({line:b.line,vector:vectors[i]}))})
       progress(updated.size,rows.length)
     }
     signal.throwIfAborted()
   },true)
   if(epoch!==generation)throw Error('Folder changed.')
   vectorCache=updated
   return updated.size
 }
 const cacheFile=path.join(storage,'index-'+digest(await fs.realpath(root))+'.bin')
 const persistent=vault?.isEncryptionAvailable()===true
 root=await fs.realpath(root)
 const files=new Set(), opened=new Map()
 let count=0
 async function visit(dir,depth){
  if(depth>10||count>=10000||files.size>=3000)return
  const rows=await fs.readdir(dir,{withFileTypes:true}).catch(()=>[])
  for(const e of rows){
   if(++count>10000||files.size>=3000)break
   if(e.isSymbolicLink()||blocked.test(e.name)||sensitive.test(e.name))continue
   const file=path.join(dir,e.name)
   if(e.isDirectory())await visit(file,depth+1)
   else if(e.isFile()&&allowed.test(e.name))files.add(path.relative(root,file))
  }
 }
 await visit(root,0)
 async function inspect(key){
  if(!files.has(key))throw Error('Choose a listed file.')
  const file=path.join(root,key)
  let cur=root
  for(const part of key.split(path.sep)){
    cur=path.join(cur,part)
    if((await fs.lstat(cur)).isSymbolicLink())throw Error('Links are excluded.')
  }
  if(await fs.realpath(file)!==file)throw Error('Path changed. Reopen the folder.')
  const stat=await fs.stat(file)
  if(!stat.isFile()||stat.nlink!==1||stat.size>256*1024)throw Error('Choose a regular UTF-8 file under 256 KB.')
  const bytes=await fs.readFile(file)
  const text=bytes.toString('utf8')
  if(text.includes('\0')||!Buffer.from(text).equals(bytes))throw Error('Choose a UTF-8 text file.')
  return {file,text,hash:digest(bytes),mode:stat.mode}
 }
 // Reopen only after the user reselects the folder. Never retain document bodies.
 async function restore(){
   if(!persistent)return false
   try{
     const stat=await fs.lstat(cacheFile)
     if(!stat.isFile()||stat.size>16000000)return false
     const entries=JSON.parse(vault.decryptString(await fs.readFile(cacheFile)))
     const known=new Map(entries.map(row=>[row.file,row]))
     await build(known)
     return true
   }catch{return false}
 }
 async function forget(){
   clear();cancel();vectorCache.clear()
   await fs.unlink(cacheFile).catch(e=>{if(e.code!=='ENOENT')throw e})
 }
 let index=[],generation=0
 function clear(){generation++;index=[]}
 async function build(known=new Map()){
  clear()
  const epoch=generation, rows=[]
  let bytes=0
  for(const file of files){
   if(epoch!==generation)throw Error('Indexing cancelled.')
   if(rows.length>=600||bytes>=12000000)break
   const doc=await inspect(file).catch(()=>null)
   if(!doc)continue
   bytes+=Buffer.byteLength(doc.text)
   const cached=known.get(file)
   if(cached?.hash===doc.hash&&Array.isArray(cached.words)){
     rows.push({...cached,words:new Set(cached.words)})
     continue
   }
   const terms=doc.text.toLowerCase().match(/[\p{L}\p{N}_]{3,50}/gu)||[]
   rows.push({file,hash:doc.hash,words:new Set(terms.slice(0,4000))})
  }
  if(epoch!==generation)throw Error('Indexing cancelled.')
  let saved=false
  if(persistent){
    const data=JSON.stringify(rows.map(row=>({...row,words:[...row.words]})))
    if(Buffer.byteLength(data)<10000000){
      await fs.mkdir(storage,{recursive:true})
      const tmp=cacheFile+'.'+crypto.randomUUID()
      try{
        await fs.writeFile(tmp,vault.encryptString(data),{flag:'wx',mode:0o600})
        if(epoch!==generation)throw Error('Indexing cancelled.')
        await fs.rename(tmp,cacheFile)
        saved=true
      }finally{await fs.unlink(tmp).catch(()=>{})}
    }else await fs.unlink(cacheFile).catch(()=>{})
  }
  if(epoch!==generation)throw Error('Indexing cancelled.')
  index=rows
  return saved?{count:rows.length,saved}:{count:rows.length}
 }
 async function refresh(){
  const epoch=generation
  if((await fs.realpath(root))!==root||(await fs.lstat(root)).isSymbolicLink())throw Error('Folder changed. Reopen the folder.')
  const known=new Map(index.map(row=>[row.file,{hash:row.hash,file:row.file,words:[...row.words]}]))
  count=0;files.clear()
  await visit(root,0)
  if(epoch!==generation)throw Error('Indexing cancelled.')
  return {...await build(known),files:[...files].sort()}
 }
 async function status(){
  // Read only. Disable git's configurable external hooks, optional locks and file system monitors.
  if(!(await fs.lstat(path.join(root,'.git')).catch(()=>null))?.isDirectory())throw Error('Open the root of a Git repository.')
  const exec=require('node:util').promisify(require('node:child_process').execFile)
  const git=process.platform==='win32'?path.join(process.env.ProgramFiles,'Git','cmd','git.exe'):'/usr/bin/git'
  const args=['--no-pager','--no-optional-locks','-c','core.hooksPath=NUL','-c','core.fsmonitor=false','diff','--cached','--name-status','--no-ext-diff','--no-textconv','--no-renames','--ignore-submodules=all']
  try{
    const {stdout}=await exec(git,args,{cwd:root,windowsHide:true,timeout:6000,maxBuffer:65536,env:{...process.env,GIT_TERMINAL_PROMPT:'0',GIT_ALLOW_PROTOCOL:''}})
    return stdout.trimEnd()||'No staged changes.'
  }catch{throw Error('Cannot read repository status. Check your Git installation.')}
 }
 async function query(question,meaning=false){
  const epoch=generation
  const terms=[...new Set(String(question).toLowerCase().match(/[\p{L}\p{N}_]{3,50}/gu)||[])].filter(w=>!['what','show','which','the','does','how','where','why','from','for','are','can','this'].includes(w)).slice(0,25)
  const needle=meaning?await withEncoder(async w=>(await w.embed([String(question).slice(0,1200)]))[0]):null
  if(epoch!==generation)throw Error('Folder closed.')
  const matches=index.map(row=>{
    const exact=terms.reduce((n,t)=>n+(row.words.has(t)?1:0)+(row.file.toLowerCase().includes(t)?2:0),0)
    let best=0,at=0
    if(needle){
      const cached=vectorCache.get(row.file)
      if(cached?.hash!==row.hash)throw Error('Refresh semantic search first.')
      for(const {vector,line} of cached.parts){
        const value=semantic.similarity(needle,vector)
        if(value>best){best=value;at=line}
      }
    }
    return {...row,at:best>=0.32?at:0,score:exact+(best>=0.32?4*best:0)}
  }).filter(r=>r.score).sort((a,b)=>b.score-a.score).slice(0,6)
  const result=[]
  for(const {file,hash,at} of matches){
   const doc=await inspect(file).catch(()=>null)
   if(epoch!==generation)throw Error('Folder closed.')
   if(!doc||doc.hash!==hash)throw Error('A matching file changed. Update the index and try again.')
   const lines=doc.text.split('\n')
   let top=at?at-1:0,high=at?1:0
   for(let i=0;i<lines.length;i++){
    const line=lines[i].toLowerCase()
    const score=terms.filter(t=>line.includes(t)).length
    if(score>high){top=i;high=score}
   }
   const start=Math.max(0,top-2)
   result.push({file,line:start+1,content:lines.slice(start,start+30).join('\n').slice(0,1200)})
  }
  return result
 }
 async function read(key){
  const v=await inspect(key)
  opened.set(key,v.hash)
  return v.text
 }
 async function save(key,text,expected,confirm){
  if(typeof text!=='string'||!text.trim()||text.includes('\0')||Buffer.byteLength(text)>262144)throw Error('Check the proposed text.')
  const old=await inspect(key)
  if(old.hash!==opened.get(key)||old.text!==expected)throw Error('File changed. Reopen it before saving.')
  if(!await confirm(old.file))return null
  const tmp=old.file+'.x1-'+crypto.randomUUID()
  await fs.mkdir(storage,{recursive:true})
  const backup=path.join(storage,crypto.randomUUID()+'-'+path.basename(key))
  await fs.writeFile(backup,old.text,{flag:'wx',mode:0o600})
  try{
   await fs.writeFile(tmp,text,{flag:'wx',mode:old.mode})
   if((await inspect(key)).hash!==old.hash)throw Error('File changed. Reopen the folder.')
   await fs.rename(tmp,old.file)
   opened.set(key,digest(text))
   return backup
  }finally{await fs.unlink(tmp).catch(()=>{})}
 }
 return {name:path.basename(root),files:[...files].sort(),read,save,build,refresh,embedIndex,cancel,status,clear,query,restore,forget,count:()=>index.length}
}
function checkSyntax(name,text){
 if(typeof text!=='string'||text.length>262144||!/\.(?:c?js|json)$/i.test(name))throw Error('Choose a JavaScript or JSON file.')
 try{
   if(/\.json$/i.test(name))JSON.parse(text)
   else new (require('node:vm').Script)(text,{filename:'proposal.js',displayErrors:false})
   return 'Syntax check passed.'
 }catch(e){return 'Syntax check failed. '+String(e.message).slice(0,160)}
}
function attach(register,win){
 const {dialog,app}=require('electron')
 const runtime=app.isPackaged?path.join(process.resourcesPath,'engine'):path.resolve(__dirname,'../runtime/win-x64')
 const encoder=(signal,install)=>semantic.open(runtime,path.join(app.getPath('userData'),'search-encoder'),signal,install)
 let current
 const cancel=()=>current?.cancel()
 win.once('closed',cancel)
 app.once('before-quit',cancel)
 register('project',async arg=>{
  if(arg?.op==='cancel')return cancel()
  if(!win.isFocused())throw Error('Focus X1 Chat first.')
  if(arg?.op==='close'){await current?.forget();current=undefined;return}
  if(arg?.op==='open'){
    const pick=await dialog.showOpenDialog(win,{title:'Choose a local project folder',properties:['openDirectory']})
    if(pick.canceled)return null
    current?.cancel();current?.clear()
    current=await project(pick.filePaths[0],path.join(app.getPath('userData'),'project-backups'),require('electron').safeStorage,encoder)
    const restored=await current.restore()
    return {name:current.name,files:current.files,indexed:restored?current.count():undefined}
  }
  if(!current)throw Error('Open a project first.')
  if(arg.op==='check')return checkSyntax(arg.key,arg.text)
  if(arg.op==='index')return current.refresh()
  if(arg.op==='status')return current.status()
  if(arg.op==='embed'){
    const active=current
    return active.embedIndex((done,total)=>{
      if(current===active&&!win.isDestroyed())win.webContents.send('yuri:search-progress',{done,total})
    })
  }
  if(arg.op==='query')return current.query(arg.text,arg.semantic===true)
  if(arg.op==='clear')return current.forget()
  if(arg.op==='read')return current.read(arg.key)
  if(arg.op==='save'){
   const target=current
   return target.save(arg.key,arg.text,arg.expected,async file=>{
    const d=await require('./popup.cjs').showMessageBox(win,{type:'question',buttons:['Cancel','Save reviewed change'],defaultId:0,cancelId:0,message:'Replace this file and keep a private backup?',detail:file})
    return d.response===1&&target===current
   })
  }
 })
}
module.exports={project,attach,checkSyntax}
