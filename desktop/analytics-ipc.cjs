const fs = require('node:fs')
const path = require('node:path')
const { randomUUID } = require('node:crypto')
const { app, ipcMain } = require('electron')
const { createMetrics } = require('./analytics.cjs')
function attach(win,url){
  const file=path.join(app.getPath('userData'),'optional-usage.json')
  const metrics=createMetrics({
    platform:'Windows',version:app.getVersion(),models:require('./models.json').map(m=>m.id),uuid:randomUUID,
    read:()=>JSON.parse(fs.readFileSync(file,'utf8')),
    write:record=>{
      if(!record){fs.rmSync(file,{force:true});return}
      fs.writeFileSync(file+'.tmp',JSON.stringify(record),{mode:0o600})
      fs.renameSync(file+'.tmp',file)
    }
  })
  const trusted=e=>e.sender===win.webContents && e.senderFrame===win.webContents.mainFrame && new URL(e.senderFrame.url).origin===url
  ipcMain.handle('metrics:consent',(e,on)=>{
    if(!trusted(e))return false
    return typeof on==='boolean' && win.isFocused()?metrics.consent(on):metrics.enabled()
  })
  const model=(e,id)=>{
    if(trusted(e))metrics.update('model',id)
  }
  ipcMain.on('metrics:model',model)
  win.once('closed',()=>{
    ipcMain.removeHandler('metrics:consent')
    ipcMain.removeListener('metrics:model',model)
  })
  win.webContents.once('did-finish-load',()=>metrics.ready(process.uptime()*1000))
  win.webContents.on('render-process-gone',(_,detail)=>{
    if(['crashed','oom','abnormal-exit'].includes(detail.reason))metrics.update('crashed')
  })
  win.on('focus',()=>metrics.update('active'))
  let lastInput=0
  win.webContents.on('before-input-event',()=>{
    if(Date.now()-lastInput>60000){lastInput=Date.now();metrics.update('active')}
  })
  return metrics
}
module.exports={attach}
