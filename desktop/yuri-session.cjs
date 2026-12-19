const { session, instructions } = require('./yuri-actions.cjs')

function connect(win, register, stopVoice) {
  const { app, dialog, BrowserWindow, globalShortcut, screen }=require('electron')
  const desktop=session(), available=new Map()
  const accelerator='Control+Alt+Y'
  let live=false, sharing=false, badge, registered=false, timer, generation=0
  const emit=(topic,value)=>{if(!win.isDestroyed()) win.webContents.send('yuri:'+topic,value)}
  function stop(notify=true) {
    generation++
    live=sharing=false
    stopVoice()
    available.clear()
    desktop.reset()
    clearTimeout(timer)
    if (registered) globalShortcut.unregister(accelerator)
    registered=false
    if(badge && !badge.isDestroyed()) badge.destroy()
    badge=undefined
    if(notify) emit('ended')
  }
  function badgeState() {
    if(!live && !sharing) return stop(false)
    if(!registered) registered=globalShortcut.register(accelerator,()=>stop())
    if(!registered) {stop(false);throw Error('Ctrl+Alt+Y is unavailable. Close the other app using this shortcut.')}
    if (!badge) {
      const area=screen.getDisplayMatching(win.getBounds()).workArea
      badge=new BrowserWindow({show:false,frame:false,alwaysOnTop:true,skipTaskbar:true,resizable:false,
        width:330,height:46,x:area.x+area.width-346,y:area.y+16,backgroundColor:'#231e1a',
        webPreferences:{sandbox:true,nodeIntegration:false,contextIsolation:true}})
      const current=badge
      badge.on('closed',()=>{if(current===badge && (sharing||live))stop()})
      badge.webContents.on('render-process-gone',()=>{if(badge===current)stop()})
      badge.webContents.on('will-navigate',e=>e.preventDefault())
      badge.webContents.setWindowOpenHandler(()=>({action:'deny'}))
      badge.webContents.on('did-finish-load',()=>{if(badge===current)current.showInactive()})
      timer=setTimeout(()=>stop(),30*60*1000)
      timer.unref()
    }
    const status=live && sharing?'Voice + window':live?'Voice on':'Window shared'
    const html='<body style="background:#231e1a;color:#fff3e8;font:13px Segoe UI;margin:0;display:flex;align-items:center;justify-content:space-between;padding:7px 10px;-webkit-app-region:drag"><b><span style="color:#ff8756">●</span> Yuri · '+status+'</b><button onclick="window.close()" style="-webkit-app-region:no-drag;color:white;background:#a33a1e;border:none;border-radius:9px;padding:8px;cursor:pointer">Stop · Ctrl+Alt+Y</button></body>'
    badge.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent(html)).catch(()=>{if(badge===current)stop()})
  }
  function requireFocus() {
    if(!win.isFocused()) throw Error('Focus X1 Chat to continue.')
  }
  const safe=fn=>async arg=>{
    try {return await fn(arg)}
    catch(e){return {error:e.name==='AbortError'?'Stopped.':e.message}}
  }
  register('continuous',safe(async()=>{
    requireFocus()
    live=true
    badgeState()
    return {ok:true}
  }))
  register('pause',()=>{
    if(live){live=false;stopVoice();badgeState()}
  })
  register('windows',safe(async()=>{
    requireFocus()
    if(sharing) throw Error('Stop sharing before switching windows.')
    const windows=await desktop.list()
    available.clear()
    windows.forEach(w=>available.set(w.token,w.title))
    return {windows}
  }))
  register('scan',safe(async token=>{
    if(token) {
      requireFocus()
      if(sharing) throw Error('Stop sharing before switching windows.')
      const epoch=generation
      const choices=available.get(token)
      if(!choices) throw Error('Select a listed window.')
      const answer=await dialog.showMessageBox(win,{title:'Yuri',type:'question',buttons:['Cancel','Share window'],
        defaultId:0,cancelId:0,message:'Let Yuri see this window?',detail:choices+'\n\nYuri will take local snapshots on requests. Keep private information out of view. Clicks and typing require separate approval.'})
      if(epoch!==generation || answer.response!==1) return {error:'Sharing cancelled.'}
      sharing=true
      badgeState()
    }
    if(!sharing) throw Error('Select a window first.')
    const epoch=generation
    try {return await desktop.scan(token)}
    catch(e){if(generation===epoch)stop(false);throw e}
  }))
  register('parse',safe(({text,controls})=>{
    if(typeof text!=='string'||text.length>1000||!Array.isArray(controls)||controls.length>100)throw Error('Invalid task.')
    return {steps:instructions(text,controls)}
  }))
  register('execute',safe(async({id,steps})=>{
    requireFocus()
    if(!sharing)throw Error('No shared window.')
    return desktop.execute(id,steps,async (title,actions)=>{
      const list=actions.map((a,i)=> (i+1)+'. '+a.op.toUpperCase()+' #'+a.id+' '+JSON.stringify(a.name)+(a.text?' ← '+JSON.stringify(a.text):'')).join('\n')
      if(list.length>1450)throw Error('Shorten this task so you can review every action.')
      const answer=await dialog.showMessageBox(win,{type:'question',buttons:['Cancel','Run steps'],cancelId:0,defaultId:0,
        title:'Yuri · Review actions',message:'Allow these actions in '+title+'?',detail:list+'\n\nCheck the target and text. Clicks can submit changes. Ctrl+Alt+Y stops the task.'})
      return answer.response===1
    },index=>emit('progress',index))
  }))
  win.webContents.on('did-start-navigation',(_event,_url,inPlace,main)=>{if(main && !inPlace)stop(false)})
  win.webContents.on('render-process-gone',()=>stop(false))
  win.once('closed',()=>stop(false))
  app.once('before-quit',()=>stop(false))
  return {stop,labels:desktop.labels,live:()=>live,generation:()=>generation}
}
module.exports={connect}
