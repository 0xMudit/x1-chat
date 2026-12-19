const fs=require('node:fs')
const path=require('node:path')

const bindings=[['Control+Shift+Y','prompt'],['Control+Alt+Space','voice']]
const loginOptions={path:process.execPath,args:['--tray']}

function resident(win,origin,session,icon,electron=require('electron')){
  const {app,Tray,Menu,ipcMain,globalShortcut,powerMonitor}=electron
  const marker=path.join(app.getPath('userData'),'keep-in-tray')
  const unavailable=[],registered=[]
  let tray,exiting=false,ready=false,locked=false
  const installed=app.isPackaged
  const startup=()=>installed && app.getLoginItemSettings(loginOptions).openAtLogin
  const keep=()=>!!tray && fs.existsSync(marker)
  function activate(mode){
    if(exiting||win.isDestroyed()||locked)return
    if(ready && mode)session.activate(mode)
    else session.restore()
  }
  function settings(error){
    return {startup:startup(),tray:keep(),installed,unavailable,error}
  }
  function update(value){
    try{
      if(typeof value?.startup==='boolean' && installed && tray){
        app.setLoginItemSettings({...loginOptions,openAtLogin:value.startup})
        if(startup()!==value.startup)throw Error('Windows did not apply the startup preference.')
      }
      if(typeof value?.tray==='boolean'&&tray){
        if(value.tray)fs.writeFileSync(marker,'1')
        else fs.rmSync(marker,{force:true})
      }
      return settings()
    }catch{return settings('Could not change that preference. Check Windows Startup Apps.')}
  }
  function menu(){
    tray.popUpContextMenu(Menu.buildFromTemplate([
      {label:'Open X1 Chat',click:()=>activate()},
      {label:'Ask Yuri',click:()=>activate('prompt')},
      {label:'Speak once',click:()=>activate('voice')},
      {label:'Stop Yuri',click:()=>session.stop()},
      {type:'separator'},
      {label:'Keep X1 in tray on close',type:'checkbox',checked:keep(),click:item=>update({tray:item.checked})},
      {label:'Start in tray at sign-in',type:'checkbox',enabled:installed,checked:startup(),click:item=>update({startup:item.checked})},
      {type:'separator'},
      {label:'Quit X1 Chat',click:()=>app.quit()},
    ]))
  }
  try{
    tray=new Tray(icon)
    tray.setToolTip('X1 Chat · Right-click for Yuri')
    tray.on('click',()=>activate())
    tray.on('right-click',menu)
  }catch{unavailable.push('System tray');win.show()}
  win.on('close',e=>{
    if(!exiting && keep()){
      e.preventDefault()
      session.stop(false)
      win.webContents.send('yuri:ended')
      win.hide()
    }
  })
  win.webContents.on('did-finish-load',()=>{ready=true})
  win.webContents.on('did-start-navigation',(_,url,inPlace,main)=>{if(main&&!inPlace)ready=false})
  ipcMain.handle('x1:desktop',(event,value)=>{
    if(event.sender!==win.webContents || event.senderFrame!==win.webContents.mainFrame ||
        new URL(event.senderFrame.url).origin!==origin)throw Error('Invalid window')
    ready=true
    if(value!==undefined&&!win.isFocused())return settings('Focus X1 Chat to change preferences.')
    return update(value)
  })
  for(const [keys,mode] of bindings){
    try{if(globalShortcut.register(keys,()=>activate(mode))){registered.push(keys);continue}}catch{}
    unavailable.push(keys.replace('Control','Ctrl'))
  }
  function lock(){locked=true;session.stop(false);if(!win.isDestroyed())win.webContents.send('yuri:ended')}
  function unlock(){locked=false}
  powerMonitor.on('lock-screen',lock)
  powerMonitor.on('unlock-screen',unlock)
  powerMonitor.on('suspend',lock)
  powerMonitor.on('resume',unlock)
  function dispose(){
    if(exiting)return
    exiting=true
    for(const keys of registered)globalShortcut.unregister(keys)
    ipcMain.removeHandler('x1:desktop')
    powerMonitor.removeListener('lock-screen',lock)
    powerMonitor.removeListener('unlock-screen',unlock)
    powerMonitor.removeListener('suspend',lock)
    powerMonitor.removeListener('resume',unlock)
    tray?.destroy()
  }
  app.once('before-quit',dispose)
  win.once('closed',dispose)
}
module.exports={resident}
