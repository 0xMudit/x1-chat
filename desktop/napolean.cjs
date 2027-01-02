const path=require('node:path')
const fs=require('node:fs/promises')
const {plan,help}=require('./napolean-plan.cjs')
const scopes=['files','apps','web']
const allowedKeys=value=>value&&scopes.every(k=>typeof value[k]==='boolean')
const disabled={apps:false,web:false,files:false}
function permissions(app){
  const file=path.join(app.getPath('userData'),'napolean-access-v1.json')
  let writing=false
  async function read(){
    try{
      const data=JSON.parse(await fs.readFile(file,'utf8'))
      if(allowedKeys(data))return {...data,configured:true}
    }catch{}
    return {...disabled,configured:false}
  }
  async function save(value){
    if(writing||!allowedKeys(value))throw Error('Invalid permission change')
    writing=true
    try{
      const {files,apps,web}=value
      await fs.writeFile(file+'.tmp',JSON.stringify({files,apps,web}),{mode:0o600})
      await fs.rename(file+'.tmp',file)
      return read()
    }finally{writing=false}
  }
  return {read,save}
}
const compare={gt:(a,b)=>a>b,ge:(a,b)=>a>=b,lt:(a,b)=>a<b,le:(a,b)=>a<=b}
async function scan(root,step,signal,limit=30000){
  const base=await fs.realpath(root)
  const stack=[base],top=[]
  let count=0,visited=0,skipped=0,limited=false
  const deadline=Date.now()+15000
  outer:while(stack.length){
    signal.throwIfAborted()
    const dir=stack.pop()
    try{
      if(await fs.realpath(dir)!==dir){skipped++;continue}
      for await(const entry of await fs.opendir(dir)){
        signal.throwIfAborted()
        if(++visited>limit || Date.now()>deadline){limited=true;break outer}
        if(entry.isSymbolicLink()){skipped++;continue}
        const full=path.join(dir,entry.name)
        if(entry.isDirectory()){stack.push(full);continue}
        if(!entry.isFile() || (step.extensions.length&&!step.extensions.includes(path.extname(entry.name).slice(1).toLowerCase())))continue
        let stat
        try{stat=await fs.lstat(full)}catch{skipped++;continue}
        if(!stat.isFile() || !compare[step.compare](stat.size,step.bytes))continue
        count++
        top.push({name:path.relative(base,full),size:stat.size})
        top.sort((a,b)=>b.size-a.size)
        if(top.length>25)top.pop()
      }
    }catch(err){
      signal.throwIfAborted()
      if(dir===base)throw err
      skipped++
    }
  }
  const folder=step.folder[0].toUpperCase()+step.folder.slice(1)
  const summary='Found '+count+' matching file'+(count===1?'':'s')+' in '+folder+(step.filter?' · '+step.filter:'')+'.'+
    (count>25?' Showing the 25 largest.':'')+(limited?' Partial scan. Time or entry limit reached.':'')+(skipped?' Skipped '+skipped+' links or inaccessible entries.':'')
  const lines=top.map(({name,size})=>(size<1e6?size+' bytes':(size/1e6).toFixed(2)+' MB')+'   '+name.replace(/[\x00-\x1f\x60~\u202a-\u202e\u2066-\u2069]/g,'_').slice(0,400))
  return {reply:summary,content:summary+(count?'\n\n~~~text\n'+lines.join('\n')+'\n~~~':'')}
}
function attach({register,win,app,shell,launch,voice,session,browserTasks,confirm,engine}){
  const access=permissions(app)
  let active
  const cancel=()=>active?.abort()
  win.once('closed',cancel)
  win.webContents?.on('render-process-gone',cancel)
  win.webContents?.on('did-start-navigation',(_event,_url,inPlace,main)=>{if(main&&!inPlace)cancel()})
  register('napolean-cancel',cancel)
  register('napolean-access',value=>{
    if(value===undefined)return access.read()
    if(!win.isFocused())throw Error('Focus X1 Chat to change access.')
    cancel()
    return access.save(value)
  })
  register('napolean',async text=>{
    if(typeof text!=='string')return {reply:help}
    let request=plan(text)
    if(!request?.steps&&!request?.goal)return {reply:request?.error||help}
    if(active)return {reply:'Napolean is busy. Stop the current task or wait for it to finish.'}
    if(!win.isFocused()&&!voice())return {reply:'Return to X1 Chat first.'}
    const controller=active=new AbortController()
    const {signal}=controller
    const results=[]
    try{
      const granted=await access.read()
      let proposal
      signal.throwIfAborted()
      if(request.goal){
        if(!scopes.some(scope=>granted[scope]))return {reply:'Enable the access you need in Settings → Yuri → Napolean, then send your request again.'}
        proposal=await require('./napolean-planner.cjs').propose(request.goal,engine,signal)
        signal.throwIfAborted()
        if(!proposal.steps)return {reply:proposal.error}
        request=proposal
      }
      const missing=request.steps.find(step=>!granted[step.scope])
      if(missing)return {reply:'Napolean needs '+({files:'file search',apps:'app and folder',web:'web search'})[missing.scope]+' access. Enable it under Settings → Yuri → Napolean.'}
      if(proposal){
        if(!await confirm('Napolean planned these steps locally.\n\n'+proposal.summary+'\n\nRun this plan once?',signal))return {reply:'Plan cancelled. No steps ran.'}
        signal.throwIfAborted()
      }
      for(const step of request.steps){
        signal.throwIfAborted()
        if(step.delegate==='pc'){
          if(session.handsFree())return {reply:'Use “Napolean shared apps” in an existing session, or stop sharing first.'}
          try{
            session.pcTask(cancel)
            return await require('./napolean-pc.cjs').runPC(step.instruction,{signal,confirm,engine,launch,bindPause:session.pcPause,progress:session.pcProgress})
          }finally{session.pcTask(undefined)}
        }
        if(step.delegate){
          const shared=step.delegate==='shared'
          if(shared&&!session.handsFree())return {reply:'Choose Hands-free tasks in Yuri and share your windows first.'}
          const stop=()=>shared?session.stop():browserTasks.cancel()
          signal.addEventListener('abort',stop,{once:true})
          try{
            const result=await (shared?session.runSharedTask(step.instruction):browserTasks.runBrowserTask(step.instruction))
            signal.throwIfAborted()
            return {reply:result?.error||result?.reply||'No action confirmed.',content:result?.content}
          }finally{signal.removeEventListener('abort',stop)}
        }
        if(step.scope==='files'){
          const result=await scan(app.getPath(step.folder),step,signal)
          results.push(result)
          if(step.report){
            signal.throwIfAborted()
            if(!await confirm('Save the displayed file names and sizes as a new text report in Downloads?',signal)){
              results.push({reply:'Report not saved.'})
              break
            }
            signal.throwIfAborted()
            const name='Napolean-'+require('node:crypto').randomUUID().slice(0,8)+'.txt'
            await fs.writeFile(path.join(app.getPath('downloads'),name),result.content.replace(/~~~(?:text)?/g,''),{flag:'wx',signal})
            results.push({reply:'Saved '+name+' in Downloads.'})
          }
        }
        else if(step.scope==='apps'){
          if(!await launch(step.target) && await shell.openPath(app.getPath(step.target)))throw Error('Folder unavailable')
          results.push({reply:'Opened '+step.target+'.'})
        }else{
          await shell.openExternal(step.url)
          const reply=step.shopping?'Opened shopping results in your default browser. Choose a product, size and seller, then review the total and complete checkout yourself. No order was placed.':'Opened search results in your default browser.'
          results.push({reply,content:reply+'\n\n[View results]('+step.url+')'})
        }
      }
      signal.throwIfAborted()
    }catch{
      if(signal.aborted)return {reply:'Napolean stopped. Already opened windows may remain open.'}
      results.push({reply:'Could not finish this step. Check Windows access and try again. Remaining steps were skipped.'})
    }finally{active=undefined}
    return {reply:results.map(x=>x.reply).join(' '),content:results.map(x=>x.content||x.reply).join('\n\n')}
  })
  return cancel
}
module.exports={attach,permissions,scan}
