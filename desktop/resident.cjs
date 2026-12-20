const fs=require('node:fs')
const path=require('node:path')

const bindings=[['Control+Shift+Y','prompt'],['Control+Alt+Space','voice']]
const loginOptions={path:process.execPath,args:['--tray']}

function resident(win,origin,session,icon,electron=require('electron'),readOnly=!!process.env.X1_DESKTOP_SMOKE){
  const {app,Tray,Menu,ipcMain,globalShortcut,powerMonitor}=electron
  const shortcuts=path.join(app.getPath('userData'),'shortcut-settings.json')
  const valid=key=>/^Control\+(Shift|Alt)\+([A-Z]|Space)$/.test(key)&&key!=='Control+Alt+Y'
  let keysNow=bindings.map(v=>v[0])
  try{
    const custom=JSON.parse(fs.readFileSync(shortcuts,'utf8'))
    if(Array.isArray(custom)&&custom.length===2&&custom.every(valid)&&new Set(custom).size===2)keysNow=custom
  }catch{}
  const marker=path.join(app.getPath('userData'),'keep-in-tray')
  const unavailable=[],registered=[]
  let tray,exiting=false,ready=false,locked=false
  const installed=app.isPackaged
  const startup=()=>installed && app.getLoginItemSettings(loginOptions).openAtLogin
  const keep=()=>!!tray && fs.existsSync(marker)
  function activate(mode){
    if(locked||exiting||win.isDestroyed())return
    if(ready && mode)session.activate(mode)
    else session.restore()
  }
  function settings(error){
    return {keys:keysNow.map(v=>v.replace('Control','Ctrl')),startup:startup(),tray:keep(),installed,unavailable,error}
  }
  function update(value){
    try{
      if(value?.change){
        const {index,keys}=value.change
        if(![0,1].includes(index)||!valid(keys)||keysNow[1-index]===keys)throw Error('Select another shortcut.')
        if(keysNow[index]!==keys){
          if(!globalShortcut.register(keys,()=>activate(bindings[index][1])))throw Error('Shortcut is in use. Choose another.')
          const next=[...keysNow];next[index]=keys
          try{fs.writeFileSync(shortcuts,JSON.stringify(next))}catch(e){globalShortcut.unregister(keys);throw e}
          const old=keysNow[index],i=registered.indexOf(old)
          if(i!==-1){globalShortcut.unregister(old);registered.splice(i,1)}
          const j=unavailable.indexOf(old.replace('Control','Ctrl'));if(j!==-1)unavailable.splice(j,1)
          registered.push(keys);keysNow=next
        }
      }
      if(typeof value?.startup==='boolean' && installed && tray){
        app.setLoginItemSettings({...loginOptions,openAtLogin:value.startup})
        if(startup()!==value.startup)throw Error('Windows did not apply the startup preference.')
      }
      if(typeof value?.tray==='boolean'&&tray){
        if(value.tray)fs.writeFileSync(marker,'1')
        else fs.rmSync(marker,{force:true})
      }
      return settings()
    }catch(e){return settings(value?.change?e.message:'Could not change that preference. Check Windows Startup Apps.')}
  }
  ipcMain.handle('x1:desktop',(event,value)=>{
    if(event.sender!==win.webContents || event.senderFrame!==win.webContents.mainFrame ||
        new URL(event.senderFrame.url).origin!==origin)throw Error('Invalid window')
    if(readOnly)return settings()
    ready=true
    if(value!==undefined&&!win.isFocused())return settings('Focus X1 Chat to change preferences.')
    return update(value)
  })
  if(readOnly){
    win.once('closed',()=>ipcMain.removeHandler('x1:desktop'))
    return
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
  for(const [i,keys] of keysNow.entries()){
    const mode=bindings[i][1]
    try{if(globalShortcut.register(keys,()=>activate(mode))){registered.push(keys);continue}}catch{}
    unavailable.push(keys.replace('Control','Ctrl'))
  }
  const selectionKey='Control+Shift+U'
  try{
   if(!keysNow.includes(selectionKey)&&globalShortcut.register(selectionKey,async()=>{
     if(!ready||locked||exiting||win.isDestroyed())return
     try{
       const r=await require('./yuri-actions.cjs').native({op:'selection'})
       if(locked||exiting||win.isDestroyed()||!r.text)return
       session.restore()
       const {dialog}=require('electron')
       const result=await dialog.showMessageBox(win,{type:'question',title:'X1 Chat',message:'Insert the selected text as a draft?',detail:r.text.slice(0,700)+(r.text.length>700?'…':''),buttons:['Cancel','Insert'],defaultId:0,cancelId:0})
       if(result.response===1&&!locked&&!exiting)win.webContents.send('x1:selection',r.text)
     }catch{
       if(!locked&&!exiting)void require('electron').dialog.showMessageBox(win,{message:'Select text in a supported window first.'})
     }
   }))registered.push(selectionKey)
  }catch{}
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
