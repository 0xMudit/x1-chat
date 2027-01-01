const path=require('node:path')
const fs=require('node:fs/promises')
const {randomUUID}=require('node:crypto')

function validate(docs){
 if(!Array.isArray(docs)||docs.length>100)throw Error('Invalid document count')
 let count=0,total=0
 for(const d of docs){
  if(!d||typeof d.name!=='string'||typeof d.path!=='string'||!Array.isArray(d.pages)||d.path.length>4096||d.name.length>512)throw Error('Invalid document')
  for(const p of d.pages){
   if(typeof p!=='string'||++count>150000||(total+=p.length)>8000000)throw Error('Document limit exceeded')
  }
 }
 return docs
}
function libraryStore(dir){
 const file=path.join(dir,'knowledge-v1.json')
 return async data=>{
  if(data===undefined){
   try{return validate(JSON.parse(await fs.readFile(file,'utf8')))}
   catch(e){if(e.code==='ENOENT')return [];throw e}
  }
  validate(data)
  const tmp=file+'.'+randomUUID()+'.tmp'
  try{
   await fs.writeFile(tmp,JSON.stringify(data),{flag:'wx',mode:0o600})
   await fs.rename(tmp,file)
  }finally{await fs.unlink(tmp).catch(()=>{})}
 }
}
function attach(win,origin){
 const {app,ipcMain}=require('electron')
 const store=libraryStore(app.getPath('userData'))
 ipcMain.handle('x1:library',async(event,data)=>{
  if(win.isDestroyed()||event.sender!==win.webContents||event.senderFrame!==win.webContents.mainFrame||
    new URL(event.senderFrame.url).origin!==origin)throw Error('Local desktop access required')
  return store(data)
 })
 win.once('closed',()=>ipcMain.removeHandler('x1:library'))
}
module.exports={attach,libraryStore}
