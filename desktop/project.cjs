const path=require('node:path')
const fs=require('node:fs/promises')
const crypto=require('node:crypto')
const blocked=/^(?:\.|node_modules$|dist(?:-electron)?$|build$|target$|vendor$|coverage$|runtime$|desktop-server$|secrets?$|credentials?$|__pycache__$|venv$)/i
const allowed=/\.(?:[cm]?[jt]sx?|py|rb|rs|c|cpp|cc|h|hpp|cs|go|swift|kt|java|html?|css|scss|less|vue|svelte|mdx?|txt|sql|xml|yaml|yml|json|toml|php|dart|lua|r|scala|sh|ps1)$/i
const sensitive=/(?:^|[-_.])(?:id_rsa|secrets?|credentials?|passwords?|keys?|tokens?|private|service[-_]?account|auth|env)(?:$|[-_.])/i
const digest=bytes=>crypto.createHash('sha256').update(bytes).digest('hex')
async function project(root,storage){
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
 return {name:path.basename(root),files:[...files].sort(),read,save}
}
function attach(register,win){
 const {dialog,app}=require('electron')
 let current
 register('project',async arg=>{
  if(!win.isFocused())throw Error('Focus X1 Chat first.')
  if(arg?.op==='close'){current=undefined;return}
  if(arg?.op==='open'){
    const pick=await dialog.showOpenDialog(win,{title:'Choose a local project folder',properties:['openDirectory']})
    if(pick.canceled)return null
    current=await project(pick.filePaths[0],path.join(app.getPath('userData'),'project-backups'))
    return {name:current.name,files:current.files}
  }
  if(!current)throw Error('Open a project first.')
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
module.exports={project,attach}
