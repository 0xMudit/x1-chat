function attach(win,origin){
 const {BrowserWindow,globalShortcut,powerMonitor,ipcMain}=require('electron')
 const key='Control+Shift+Space'
 const selectionKey='Control+Shift+J'
 const path=require('node:path')
 let panel,locked=false,selection,epoch=0
 function selected(){
   if(locked||win.isDestroyed())return
   close()
   const turn=++epoch
   const shell=path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe')
   require('node:child_process').execFile(shell,['-NoProfile','-NonInteractive','-File',path.join(require('electron').app.isPackaged?process.resourcesPath:__dirname,'selected-text.ps1')],
     {windowsHide:true,timeout:4500,maxBuffer:32768},(err,result)=>{
       if(turn!==epoch||locked||win.isDestroyed()||panel&&!panel.isDestroyed())return
       selection=err?'':result.slice(0,4000)
       toggle()
     })
 }
 ipcMain.handle('x1-quick-selection',event=>{
   if(locked||!panel||panel.isDestroyed()||event.sender!==panel.webContents||event.senderFrame!==panel.webContents.mainFrame)return
   return selection
 })
 const close=()=>{epoch++;selection=undefined;if(panel&&!panel.isDestroyed())panel.destroy()}
 const lock=()=>{locked=true;close()}
 const unlock=()=>{locked=false}
 function toggle(){
   if(locked||win.isDestroyed())return
   if(panel&&!panel.isDestroyed()){close();return}
   const current=new BrowserWindow({width:640,height:410,minWidth:390,minHeight:290,title:'X1 Quick',show:false,
    backgroundColor:'#19191b',alwaysOnTop:true,autoHideMenuBar:true,skipTaskbar:true,
    webPreferences:{preload:path.join(__dirname,"quick-preload.cjs"),sandbox:true,nodeIntegration:false,contextIsolation:true}})
   panel=current
   current.once("closed",()=>{if(panel===current)selection=undefined})
   current.webContents.setWindowOpenHandler(()=>({action:'deny'}))
   current.webContents.on('will-navigate',event=>event.preventDefault())
   current.webContents.on('before-input-event',(_,input)=>{if(input.key==='Escape')close()})
   current.once('ready-to-show',()=>{if(!current.isDestroyed()&&!locked)current.show()})
   current.loadURL(origin+'/quick').catch(()=>{if(!current.isDestroyed())current.destroy()})
 }
 let bound=false,selectionBound=false
 if(process.platform==="win32")try{selectionBound=globalShortcut.register(selectionKey,selected)}catch{}
 try{bound=globalShortcut.register(key,toggle)}catch{}
 powerMonitor.on('lock-screen',lock)
 powerMonitor.on('unlock-screen',unlock)
 win.once('closed',()=>{
   close()
   ipcMain.removeHandler('x1-quick-selection')
   if(selectionBound)globalShortcut.unregister(selectionKey)
   if(bound)globalShortcut.unregister(key)
   powerMonitor.removeListener('lock-screen',lock)
   powerMonitor.removeListener('unlock-screen',unlock)
 })
 return ()=>{
   if(locked||win.isDestroyed())return
   if(panel&&!panel.isDestroyed()){panel.show();panel.focus();return}
   toggle()
 }
}
module.exports={attach}
