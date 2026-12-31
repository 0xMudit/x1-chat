function attach(win,origin){
 const {BrowserWindow,globalShortcut,powerMonitor}=require('electron')
 const key='Control+Shift+Space'
 let panel,locked=false
 const close=()=>{if(panel&&!panel.isDestroyed())panel.destroy()}
 const lock=()=>{locked=true;close()}
 const unlock=()=>{locked=false}
 function toggle(){
   if(locked||win.isDestroyed())return
   if(panel&&!panel.isDestroyed()){close();return}
   const current=new BrowserWindow({width:640,height:410,minWidth:390,minHeight:290,title:'X1 Quick',show:false,
    backgroundColor:'#19191b',alwaysOnTop:true,autoHideMenuBar:true,skipTaskbar:true,
    webPreferences:{sandbox:true,nodeIntegration:false,contextIsolation:true}})
   panel=current
   current.webContents.setWindowOpenHandler(()=>({action:'deny'}))
   current.webContents.on('will-navigate',event=>event.preventDefault())
   current.webContents.on('before-input-event',(_,input)=>{if(input.key==='Escape')close()})
   current.once('ready-to-show',()=>{if(!current.isDestroyed()&&!locked)current.show()})
   current.loadURL(origin+'/quick').catch(()=>{if(!current.isDestroyed())current.destroy()})
 }
 let bound=false
 try{bound=globalShortcut.register(key,toggle)}catch{}
 powerMonitor.on('lock-screen',lock)
 powerMonitor.on('unlock-screen',unlock)
 win.once('closed',()=>{
   close()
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
