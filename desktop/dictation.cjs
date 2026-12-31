const path=require('node:path')
const fs=require('node:fs')
const shortcut='Control+Alt+D',halt='Control+Alt+Y'

// A transcript can only be inserted in the original field after a second press.
function controller({native,capture,paint,hide,available,keys}){
 let current,expiry
 function stop(){
   clearTimeout(expiry)
   const old=current
   current=undefined
   if(old){
     old.abort.abort()
     old.audio?.cancel()
     keys.unregister(halt)
   }
   hide()
 }
 function finish(message){
   stop()
   void paint(message,'').catch(hide)
   expiry=setTimeout(hide,2400)
 }
 async function press(){
   if(!available()){stop();return}
   if(current && !current.text){stop();return}
   if(current){
     const job=current
     if(Date.now()-job.shown<650)return
     clearTimeout(expiry)
     const text=job.text
     job.text=''
     try{
       await native({...job.target,op:'dictationInsert',text},job.abort.signal)
       if(current===job)stop()
     }catch{if(current===job)finish('Check the original field. Dictation stopped.')}
     return
   }
   clearTimeout(expiry)
   if(!keys.register(halt,stop)){finish('Stop other Yuri tasks first.');return}
   const job=current={abort:new AbortController()}
   expiry=setTimeout(stop,35000)
   try{
     job.target=await native({op:'dictationTarget'},job.abort.signal)
     if(job!==current||!available()){if(job===current)stop();return}
     await paint('Preparing the microphone…','')
     if(job!==current)return
     job.audio=capture(()=>{if(job===current)void paint('Listening…','').catch(stop)})
     const result=await job.audio.done
     if(current!==job)return
     job.audio=undefined
     const text=result.text?.trim()
     if(!available()||!text||result.error){finish('No clear speech. Try again.');return}
     if(text.length>240||/[\p{Cc}\u2028-\u202e\u2066-\u2069]/u.test(text)){finish('Try a shorter, single-line phrase.');return}
     await paint('Ctrl+Alt+D to insert · Ctrl+Alt+Y to discard',text)
     if(current!==job)return
     job.shown=Date.now()
     job.text=text
     clearTimeout(expiry)
     expiry=setTimeout(stop,15000)
   }catch{if(current===job)finish(job.target?'Microphone unavailable.':'Place the cursor in a supported text field.')}
 }
 return {press,stop}
}

function attach({win,register,available,capture,electron=require('electron')}){
 const {app,globalShortcut:keys,powerMonitor,BrowserWindow,screen}=electron
 const file=path.join(app.getPath('userData'),'enable-dictation')
 let badge,enabled=false,locked=false,disconnected=false,problem=''
 function hide(){
   if(badge&&!badge.isDestroyed())badge.destroy()
   badge=null
 }
 async function paint(label,text){
   if(!badge){
     const work=screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea
     const panel=badge=new BrowserWindow({width:480,height:230,x:work.x+Math.floor((work.width-480)/2),y:work.y+work.height-258,
        backgroundColor:'#1c1c20',show:false,alwaysOnTop:true,frame:false,skipTaskbar:true,focusable:false,resizable:false,
        webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,preload:path.join(__dirname,'dictation-preload.cjs')}})
     panel.setContentProtection(true)
     panel.setIgnoreMouseEvents(true)
     await panel.loadFile(path.join(__dirname,'dictation.html'))
     if(panel!==badge)return
   }
   badge.webContents.send('dictation:display',{label,text})
   badge.showInactive()
 }
 const allowed=()=>enabled&&!locked&&!disconnected&&!win.isDestroyed()&&!win.isFocused()&&available()
 const session=controller({capture,available:allowed,keys,paint,hide,native:require('./yuri-actions.cjs').native})
 function disable(){
   session.stop()
   if(enabled)keys.unregister(shortcut)
   enabled=false
 }
 function enable(){
   if(enabled)return true
   try{enabled=keys.register(shortcut,()=>{void session.press().catch(session.stop)})}catch{enabled=false}
   problem=enabled?'':'Ctrl+Alt+D is unavailable. Free the shortcut and try again.'
   return enabled
 }
 const smoke=!!process.env.X1_DESKTOP_SMOKE
 if(!smoke&&fs.existsSync(file))enable()
 register('global-dictation',value=>{
   if(typeof value==='boolean'&&win.isFocused()&&!smoke&&!disconnected){
     try{
       if(value){
         if(enable())fs.writeFileSync(file,'1')
       }else{fs.rmSync(file,{force:true});disable();problem=''}
     }catch{disable();problem='Could not save the dictation preference.'}
   }
   return {enabled,error:problem}
 })
 const lock=()=>{locked=true;session.stop()},unlock=()=>{locked=false}
 const events=[['lock-screen',lock],['suspend',lock],['unlock-screen',unlock],['resume',unlock]]
 for(const [event,fn] of events)powerMonitor.on(event,fn)
 function dispose(){
   disconnected=true;disable()
   for(const [event,fn] of events)powerMonitor.removeListener(event,fn)
 }
 win.on('focus',session.stop)
 win.once('closed',dispose)
 app.once('before-quit',dispose)
 return session.stop
}
module.exports={controller,attach}
