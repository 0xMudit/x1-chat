const { session, instructions, browseOnce } = require('./yuri-actions.cjs')

const {workspace,infer}=require('./yuri-tasks.cjs')

function connect(win, register, stopVoice, {engine,speech,launch}) {
  const positionFile=require('node:path').join(appPath(),'yuri-position.json')
  function appPath(){return require('electron').app.getPath('userData')}
  let deadline=0
  register('remaining',()=>Math.max(0,Math.ceil((deadline-Date.now())/1000)))
  let browserController,webCancel,pcCancel,pcStep,pcPause
  let starting=false,taskSpace,guard,taskBusy=false
  const dialog=require('./popup.cjs')
  const { app, BrowserWindow, globalShortcut, screen, ipcMain }=require('electron')
  const desktop=session(), available=new Map()
  const accelerator='Control+Alt+Y'
  let live=false, sharing=false, badge, registered=false, timer, generation=0
  const emit=(topic,value)=>{if(!win.isDestroyed()) win.webContents.send('yuri:'+topic,value)}
  function releaseBadge() {
    deadline=0
    clearTimeout(timer)
    if(registered)globalShortcut.unregister(accelerator)
    registered=false
    const current=badge
    badge=undefined
    pending=undefined
    if(current && !current.isDestroyed())current.destroy()
    if(!win.isDestroyed()&&!win.webContents.isDestroyed())win.webContents.setBackgroundThrottling(true)
  }
  function stop(notify=true, show=notify) {
    if(expanded && show && !win.isDestroyed() && !win.webContents.isDestroyed())restore()
    expanded=false
    generation++
    browserController?.abort()
    pcCancel?.()
    pcCancel=pcStep=pcPause=undefined
    webCancel?.()
    webCancel=undefined
    busy=false
    status='Ready'
    indicator=''
    live=sharing=false
    taskSpace?.stop()
    taskSpace=undefined
    guard?.cancel()
    guard=undefined
    stopVoice()
    available.clear()
    desktop.reset()
    releaseBadge()
    if(notify) emit('ended')
  }
  function badgeState() {
    if(!pcCancel&&!webCancel&&!live && !sharing && !expanded) return releaseBadge()
    if(!registered) registered=globalShortcut.register(accelerator,()=>stop())
    if(!registered) {stop(false);throw Error('Ctrl+Alt+Y is unavailable. Close the other app using this shortcut.')}
    if (!badge) {
      const area=screen.getDisplayMatching(win.getBounds()).workArea
      badge=new BrowserWindow({show:false,frame:false,alwaysOnTop:true,skipTaskbar:true,resizable:false,
        width:380,height:48,x:area.x+area.width-396,y:area.y+16,backgroundColor:'#231e1a',
        webPreferences:{preload:require('node:path').join(__dirname,'yuri-dock.cjs'),sandbox:true,nodeIntegration:false,contextIsolation:true}})
      const current=badge
      badge.on('closed',()=>{if(current===badge && (sharing||live||expanded||webCancel||pcCancel))stop()})
      badge.webContents.on('render-process-gone',()=>{if(badge===current)stop()})
      badge.webContents.on('will-navigate',e=>e.preventDefault())
      badge.webContents.setWindowOpenHandler(()=>({action:'deny'}))
      badge.webContents.on('did-finish-load',()=>{if(badge===current){refresh();current.showInactive()}})
      badge.loadFile(require('node:path').join(__dirname,'yuri-dock.html')).catch(()=>{if(badge===current)stop()})
      const place=point=>{
        if(current.isDestroyed())return
        const pos=require('./display.cjs').dockPosition(point,screen.getAllDisplays(),screen.getDisplayMatching(win.getBounds()).workArea)
        current.setPosition(pos.x,pos.y)
      }
      try{place(JSON.parse(require('node:fs').readFileSync(positionFile,'utf8')))}catch{}
      const relocate=()=>place(current.getBounds())
      for(const event of ['display-removed','display-metrics-changed']){
        screen.on(event,relocate)
        current.once('closed',()=>screen.removeListener(event,relocate))
      }
      current.on('moved',()=>{if(badge!==current)return;const [x,y]=current.getPosition();try{require('node:fs').writeFileSync(positionFile,JSON.stringify({x,y}))}catch{}})
      deadline=Date.now()+1800000
      timer=setTimeout(()=>stop(),30*60*1000)
      timer.unref()
    }
    win.webContents.setBackgroundThrottling(false)
    refresh()
  }
  function requireFocus() {
    if(!win.isFocused()) throw Error('Focus X1 Chat to continue.')
  }
  const safe=fn=>async arg=>{
    try {return await fn(arg)}
    catch(e){return {error:e.name==='AbortError'?'Stopped.':e.message}}
  }
  let expanded=false, busy=false, status='Ready', quitting=false
  let pending, serial=0, indicator='', taskStep=''
  function collapse(){
    expanded=false
    emit('draft',false)
    if(!sharing && !live)releaseBadge()
    else refresh()
  }
  function restore(){
    if(win.isDestroyed()||quitting)return
    if(expanded)collapse()
    if(win.isMinimized())win.restore()
    win.show()
    win.focus()
    if(badge&&!badge.isDestroyed())refresh()
  }
  function refresh(){
    if(!badge||badge.isDestroyed())return
    const title=pcCancel?pcStep:taskBusy&&taskStep?taskStep:webCancel?'Browser task':live&&indicator?indicator:taskSpace?(live?'Voice + apps':'Apps shared'):live && sharing?'Voice + window':live?'Voice on':sharing?'Window shared':'Background'
    const area=screen.getDisplayMatching(badge.getBounds()).workArea
    const [x,y]=badge.getPosition()
    const height=expanded?215:48
    badge.setBounds({x:Math.max(area.x,Math.min(x,area.x+area.width-380)),y:Math.max(area.y,Math.min(y,area.y+area.height-height)),width:380,height})
    badge.webContents.send('yuri:status',{title:'Yuri · '+title,status,expanded,busy:busy||pending!==undefined,live})
  }
  function dock(event,op,text){
    if(!badge||badge.isDestroyed()||event.sender!==badge.webContents||event.senderFrame!==badge.webContents.mainFrame)return
    if(op==='stop')return stop()
    if(op==='show')return restore()
    if(!expanded)return
    if(op==='draft' && typeof text==='boolean')return emit('draft',text)
    if(busy||taskBusy||pending!==undefined){
      if(op==='prompt')badge.webContents.send('yuri:accepted',false)
      return
    }
    if(op==='voice'){
      live=!live
      emit('dock-voice',live)
      if(!live)stopVoice()
      refresh()
    }
    if(op==='prompt'&&typeof text==='string'&&text.trim()&&text.length<=1000){
      pending=++serial
      refresh()
      emit('prompt',{text,id:pending})
    }
  }
  register('accepted',({id,ok})=>{
    if(pending===undefined || id!==pending)return
    pending=undefined
    // The renderer accepts before React reports the working phase. Keep Send
    // locked across this gap, including when two prompts have identical replies.
    if(ok)busy=true
    if(badge&&!badge.isDestroyed())badge.webContents.send('yuri:accepted',!!ok)
    refresh()
  })
  ipcMain.on('yuri:dock',dock)
  win.once('closed',()=>ipcMain.removeListener('yuri:dock',dock))
  win.on('restore',()=>{if(expanded)collapse()})
  app.once('before-quit',()=>{quitting=true})
  const marker=require('node:path').join(app.getPath('userData'),'welcome-finished')
  const fs=require('node:fs')
  register('welcome',()=>!fs.existsSync(marker))
  register('welcomed',()=>fs.promises.writeFile(marker,'1'))
  register('background',safe(async()=>{
    requireFocus()
    expanded=true
    badgeState()
    win.minimize()
    return {ok:true}
  }))
  register('interrupt',()=>{if(!taskBusy)stopVoice()})
  register('dock-status',({message,locked,review,voice})=>{
    if(typeof message!=='string')return
    indicator=['Hey Yuri','Listening','Warming up','Paused'].includes(voice)?voice:''
    status=message.slice(0,800)
    busy=!!locked
    if(expanded && review)restore()
    refresh()
  })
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
    if(pcCancel)throw Error('Stop Napolean first.')
    requireFocus()
    if(sharing || starting) throw Error('Stop sharing before switching windows.')
    const windows=await desktop.list()
    available.clear()
    windows.forEach(w=>available.set(w.token,w.title))
    return {windows}
  }))
  register('scan',safe(async token=>{
    if(taskSpace || starting)throw Error('Stop hands-free tasks first.')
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

  register('start-tasks',safe(async input=>{
    const tokens=Array.isArray(input)?input:input?.tokens
    const readOnly=Array.isArray(input?.readOnly)?input.readOnly:[]
    requireFocus()
    if(sharing || live || starting)throw Error('Stop the current session first.')
    if(!Array.isArray(tokens)||!tokens.length||tokens.length>6||new Set(tokens).size!==tokens.length)
      throw Error('Choose up to six different apps.')
    const apps=tokens.map(token=>{
      if(readOnly.includes(token)&&String(token).startsWith('new:'))throw Error('Choose an open window for read-only access.')
      if(token==='new:Notepad'||token==='new:Calculator'){
        const inbox=token.slice(4)
        return {inbox,title:inbox+' (open on request)'}
      }
      const app=desktop.resolve(token)
      if(!app || available.get(token)!==app.title)throw Error('Choose a listed app.')
      return {...app,readOnly:readOnly.includes(token)}
    })
    const names=apps.map((a,i)=>(i+1)+'. '+a.title+(a.readOnly?' · Read only':' · Allow actions')).join('\n')
    if(names.length>900)throw Error('Choose fewer windows.')
    const epoch=generation
    starting=true
    try{
      const answer=await dialog.showMessageBox(win,{
        title:'Yuri · Hands-free tasks',type:'question',buttons:['Cancel','Allow these apps'],cancelId:0,defaultId:0,
        message:'Allow voice and tasks for up to 30 minutes?',
        detail:names+'\n\nYuri can listen in the background, inspect these windows locally, switch apps and copy text between them. It can fill empty fields without another prompt. Some apps may sync or share typed text. Keep private data out of view. Review prompts for other clicks and AI plans. Ctrl+Alt+Y stops everything.'
      })
      if(epoch!==generation||answer.response!==1)return {error:'Cancelled.'}
      desktop.reset()
      available.clear()
      taskSpace=workspace({
        apps,launch,model:(messages,signal)=>infer(engine,messages,signal),
        progress:state=>{
          taskStep=state.index?'Step '+state.index+' of '+state.total:'Planning…'
          refresh()
          emit('task-progress',state)
        },
        confirm:async(detail,signal)=>{
          if(signal.aborted)return false
          emit('task-progress',{message:'Check the Windows confirmation'})
          if(expanded)restore()
          const decision=await dialog.showMessageBox(win,{title:'Yuri · Confirm action',type:'question',
            message:'Allow this action?',detail,buttons:['Cancel','Allow'],cancelId:0,defaultId:0})
          return decision.response===1 && generation===epoch && !signal.aborted
        }
      })
      sharing=live=true
      badgeState()
      let access
      try{access=await taskSpace.prepare()}
      catch(e){if(epoch===generation)stop(false);throw e}
      if(epoch!==generation)throw Error('Stopped.')
      return {apps:apps.map((a,i)=>({name:a.title,access:access[i],readOnly:!!a.readOnly}))}
    }finally{starting=false}
  }))
  const checkpoint=require('node:path').join(appPath(),'yuri-remaining.bin')
  register('checkpoint',safe(async op=>{
    requireFocus()
    const fs=require('node:fs'),vault=require('electron').safeStorage
    if(op==='forget'){fs.rmSync(checkpoint,{force:true});return {ok:true}}
    if(!vault.isEncryptionAvailable())throw Error('Windows encryption unavailable.')
    if(op==='save'){
      const data=taskSpace?.exportRemaining()
      if(!data)throw Error('Cannot safely save these steps. Resume in this session instead.')
      const value=JSON.stringify({...data,until:Date.now()+86400000})
      fs.writeFileSync(checkpoint,vault.encryptString(value),{mode:0o600})
      return {ok:true}
    }
    if(op!=='restore'||!taskSpace||taskBusy)throw Error('Start a new shared session first.')
    if(!fs.existsSync(checkpoint))throw Error('No saved steps on this PC.')
    const data=JSON.parse(vault.decryptString(fs.readFileSync(checkpoint)))
    if(!(data.until>Date.now())){fs.rmSync(checkpoint,{force:true});throw Error('Saved steps expired.')}
    taskSpace.restoreRemaining(data)
    fs.unlinkSync(checkpoint)
    return {ok:true}
  }))
  register('remove',index=>!taskBusy&&!!taskSpace?.remove(index))
  register('pause-task',value=>win.isFocused()&&(pcPause?!!pcPause(value):taskBusy&&!!taskSpace?.pause(value)))
  const runSharedTask=safe(async text=>{
    if(!taskSpace || (!live&&!expanded&&!win.isFocused()))throw Error('Start hands-free tasks first.')
    if(taskBusy)throw Error('Wait for this task to finish.')
    taskBusy=true
    const selected=taskSpace
    let watcher
    try{
      if(live) {
        watcher=speech({mode:'guard',commands:['stop Yuri','stop listening','cancel task','stop task','stop']})
        guard=watcher
        watcher.done.then(result=>{
          if(guard===watcher && (result.text || result.error))stop()
        },()=>{if(guard===watcher)stop()})
      }
      return await selected.run(text)
    } finally {
      if(guard===watcher)guard=undefined
      watcher?.cancel()
      taskBusy=false
      taskStep=''
      refresh()
    }
  })
  register('task',runSharedTask)
  register('browse',safe(async text=>{
    if(taskSpace)throw Error('Stop the multi-app task before navigating a browser.')
    if(expanded)restore()
    if(!sharing){
      requireFocus()
      if(browserController)throw Error('Finish the pending browser action first.')
      const control=new AbortController()
      browserController=control
      try{
        const ok=await browseOnce(text,async titles=>{
          const choice=await dialog.showMessageBox(win,{
            title:'X1 Chat · Browser',message:'Allow “'+text+'” once?',
            detail:titles.map((t,i)=>(i+1)+'. '+t).join('\n'),
            buttons:['Cancel',...titles.map((_,i)=>'Window '+(i+1))],defaultId:0,cancelId:0,noLink:true
          })
          await new Promise(resolve=>setTimeout(resolve,250))
          return choice.response-1
        },control.signal)
        return {ok}
      }finally{browserController=undefined}
    }
    const ok=await desktop.browse(text,async(title,action)=>{
      const answer=await dialog.showMessageBox(win,{title:'Yuri · Browser',message:'Allow “'+action+'” in this window?',detail:title,buttons:['Cancel','Allow'],defaultId:0,cancelId:0})
      if(answer.response!==1||!sharing||win.isDestroyed())return false
      // Allow Windows to return focus from the modal before launching the helper.
      await new Promise(resolve=>setTimeout(resolve,250))
      return sharing&&!win.isDestroyed()
    })
    if(ok&&!text.startsWith('scroll')){sharing=false;desktop.reset();badgeState()}
    return {ok}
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
  const webTask=cancel=>{
    if(cancel&&pcCancel)throw Error('Napolean is working.')
    webCancel=cancel
    if(!win.isDestroyed())badgeState()
  }
  function pcTask(cancel){
    if(cancel && (sharing||webCancel||starting||taskBusy))throw Error('Stop sharing or browser tasks first.')
    pcPause=undefined
    pcCancel=cancel
    pcStep='Napolean'
    if(!win.isDestroyed())badgeState()
  }
  function pcProgress(state){
    if(!pcCancel)return
    pcStep=state.index?'Napolean '+state.index+'/'+state.total:'Napolean · Planning'
    refresh()
    emit('task-progress',state)
  }
  return {pcTask,pcPause:fn=>{if(pcCancel)pcPause=fn},pcProgress,runSharedTask,webTask,stop,restore,activate:mode=>{restore();emit('activate',mode)},background:()=>expanded,handsFree:()=>!!taskSpace,labels:()=>taskSpace?taskSpace.commands():desktop.labels(),live:()=>live,generation:()=>generation}
}
module.exports={connect}
