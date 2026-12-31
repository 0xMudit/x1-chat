const {join}=require('node:path')
const {automation}=require('./web-task.cjs')
const {infer}=require('./yuri-tasks.cjs')
const {request}=require('./web-plan.cjs')
function attachWeb({win,register,session,engine,app,dialog}){
  const driver=()=>app.isPackaged?require(join(process.resourcesPath,'app','automation','driver.cjs')):require('puppeteer-core')
  const review=async(message,detail,buttons)=>{
    if(win.isDestroyed())return 0
    if(win.isMinimized())win.restore()
    win.show()
    win.focus()
    return (await dialog.showMessageBox(win,{type:'question',title:'X1 Chat · Browser task',message,detail,
      buttons:['Cancel',...buttons],defaultId:0,cancelId:0,noLink:true})).response
  }
  const task=automation({
    driver,dir:app.getPath('downloads'),infer:(messages,signal)=>infer(engine,messages,signal),
    choose:async (options,plan,previous)=>{
      const info=previous?'Continue on '+previous:'A separate window opens with a fresh profile. Any previous task window will close.'
      const index=await review('Review '+plan.length+' browser steps',info+'\n\n'+plan.map((s,i)=>(i+1)+'. '+s).join('\n')+
        '\n\nOnly use trusted sites. Keep sensitive information out of this window. It closes after 10 idle minutes. Ctrl+Alt+Y stops the task.',options.map(o=>o.name))
      return options[index-1]
    },
    approve:async(message,details)=>await review(message,details,['Allow once'])===1,
    progress:state=>{if(!win.isDestroyed())win.webContents.send('yuri:web-progress',state)}
  })
  let running=false
  function cancel(){void task.stop()}
  register('web-cancel',cancel)
  const runBrowserTask=async text=>{
    let req
    try{req=request(text)}catch(e){return {reply:e.message}}
    if(!req)return
    if(req.close)return task.run(text)
    if(running)return {reply:'A browser task is already running.'}
    if(session.handsFree())return {reply:'Stop the shared app session before running a browser task.'}
    if(!win.isFocused()&&!session.background()&&!session.live())return {reply:'Focus X1 Chat to begin a browser task.'}
    running=true
    try{
      if(session.background())session.restore()
      session.webTask(cancel)
      return await task.run(text)
    }catch{return {reply:'Could not start the browser task. Check Ctrl+Alt+Y and the browser installation.'}}
    finally{
      running=false
      session.webTask(undefined)
    }
  }
  register('web-task',runBrowserTask)
  win.on('closed',cancel)
  win.webContents.on('render-process-gone',cancel)
  win.webContents.on('did-start-navigation',(_event,_url,inPlace,main)=>{if(main&&!inPlace)cancel()})
  app.once('before-quit',cancel)
  return {runBrowserTask,cancel}
}
module.exports={attachWeb}
