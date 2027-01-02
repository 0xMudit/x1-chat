// One job, one set of Windows handles. Never send window titles or controls to a cloud model.
const {native}=require('./yuri-actions.cjs')
const {workspace,parseTask,validatePlan,infer}=require('./yuri-tasks.cjs')
const protectedAction=/\b(?:buy|purchase|pay|checkout|check out|send money|place order|confirm order|bank|password|passcode|pin|captcha|credit card|card number|security code|verify identity|sign in|log in|delete|erase|uninstall|format disk|transfer money)\b/i
const fold=s=>s.toLowerCase().trim().replace(/\s+/g,' ')
const unsupported='Name a visible window in the request. Try “Napolean, open Notepad then type Meeting notes”.'
function resolveWindows(request,windows){
  const text=fold(request)
  const matches=new Map()
  function consider(label,w){
    label=fold(label)
    if(label.length<3||!/[a-z0-9\p{L}]/iu.test(label))return
    let from=0,index
    while((index=text.indexOf(label,from))!==-1){
      from=index+label.length
      if(!/(?:^| )(?:in|on|using|from|into|to|open|launch|focus|use|describe|summarize|switch to|go to) (?:the )?$/.test(text.slice(0,index)))continue
      if(from<text.length&&!/^[ ,;:]/.test(text.slice(from)))continue
      const prior=matches.get(index)
      if(!prior||prior.label.length<label.length)matches.set(index,{label,items:[w]})
      else if(prior.label===label&&!prior.items.includes(w))prior.items.push(w)
    }
  }
  for(const win of windows){
    if(!win.title||!win.handle||!win.pid||/^(?:Napolean|Yuri ·|X1 Chat)|(?:Google Chrome|Brave|Mozilla Firefox)$/i.test(win.title))continue
    consider(win.title,win)
    const suffix=win.title.split(' - ').at(-1)
    if(suffix!==win.title)consider(suffix,win)
    if(win.inbox)consider(win.inbox,win)
  }
  for(const name of ['Notepad','Calculator']){
    if(!windows.some(w=>w.inbox===name)&&new RegExp('\\b(?:open|launch) '+name+'\\b','i').test(text))
      consider(name,{title:name+' (launch)',inbox:name})
  }
  const apps=[]
  for(const [,match] of [...matches].sort(([a],[b])=>a-b)){
    if(match.items.length!==1)throw Error('Several windows match. Use the full window title or share the intended windows in Yuri.')
    const [w]=match.items
    if(!apps.includes(w))apps.push(w)
  }
  if(!apps.length||apps.length>6)throw Error(unsupported)
  return apps
}
async function runPC(request,{signal,confirm,launch,engine,invoke=native,bindPause=undefined,progress=()=>{}}){
  if(protectedAction.test(request))return {reply:'Complete purchases, sign-in and sensitive changes yourself.'}
  const check=()=>signal.throwIfAborted()
  check()
  const {windows}=await invoke({op:'list'},signal)
  check()
  let apps,steps
  const task=request
  try{
    apps=resolveWindows(task,windows)
    steps=parseTask(task,apps)
    if(steps)validatePlan(steps,apps,task)
    if(!steps&&apps.some(w=>!w.handle))return {reply:unsupported}
  }catch(e){return {reply:e.message}}
  const readable=steps?.every(s=>['read','describe','wait'].includes(s.op))
  const names=apps.map((w,i)=>'App '+(i+1)+' · '+w.title).join('\n')
  const detail=names+'\n\n'+request+'\n\n'+(readable?'Read only.':'Allow empty fields and window focus. Other clicks may need review.')+
    ' Only these windows, for this task. Their controls and requested snapshots can be processed locally. Ctrl+Alt+Y stops the task.'
  if(detail.length>1450)return {reply:'Use a shorter request or fewer windows.'}
  if(!await confirm(detail,signal))return {reply:'Cancelled before accessing any window.'}
  check()
  const desk=workspace({
    apps:apps.map(w=>({...w,readOnly:!!readable})),invoke,launch,progress,confirm,
    model:(messages,s)=>infer(engine,messages,s),
    guard:control=>{if(protectedAction.test(control.name))throw Error('Complete sensitive steps yourself.')}
  })
  bindPause?.(desk.pause)
  const abort=()=>desk.stop()
  signal.addEventListener('abort',abort,{once:true})
  try{
    let result=await desk.run(task)
    // The task runner saves only safe checkpoints. It revalidates controls and
    // asks for the remaining steps before resuming in the same shared windows.
    if(result.resumable && !signal.aborted){
      const issue=result.error.split(' Fix the window')[0].slice(0,320)
      if(await confirm(issue+'\n\nCorrect the window, then review the remaining steps? Completed actions will be skipped.',signal)){
        check()
        result=await desk.run('resume task')
      }
    }
    check()
    const reply=(result.error||result.reply).replace(/ Fix the window, then say .resume task. within fifteen minutes\./,' Check the window before making another request.')
    const report=[reply,...result.log].join('\n').replace(/[\x60~\u202a-\u202e\u2066-\u2069]/g,'_')
    return {reply,content:'Napolean · '+result.log.length+' completed steps\n\n~~~text\n'+report+'\n~~~'}
  }finally{
    bindPause?.(undefined)
    signal.removeEventListener('abort',abort)
    desk.stop()
  }
}
module.exports={runPC,resolveWindows}
