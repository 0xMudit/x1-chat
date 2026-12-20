const { spawn } = require('node:child_process')
const path = require('node:path')
const { randomUUID } = require('node:crypto')

function native(request, signal) {
  const { app } = require('electron')
  const dir = app.isPackaged ? path.join(process.resourcesPath,'engine') : path.resolve(__dirname,'../runtime/win-x64')
  return new Promise((resolve,reject)=>{
    const proc=spawn(path.join(dir,'YuriWindow.exe'),[],{signal,windowsHide:true,stdio:['pipe','pipe','ignore']})
    let data=''
    const timer=setTimeout(()=>proc.kill(),14000)
    proc.stdout.setEncoding('utf8')
    proc.stdout.on('data',chunk=>{data+=chunk})
    proc.on('error',()=>reject(Error('Windows controls are unavailable.')))
    proc.on('close',code=>{
      clearTimeout(timer)
      try {
        if(code!==0) throw Error()
        const result=JSON.parse(data)
        if(result.error) reject(Error(result.error))
        else resolve(result)
      } catch { reject(Error('The window did not respond.')) }
    })
    proc.stdin.on('error',()=>{})
    proc.stdin.end(JSON.stringify(request))
  })
}

function normalize(s) { return s.toLowerCase().replace(/\s+/g,' ').trim().replace(/[.?!]$/,'') }
function pick(controls, label, editable=false) {
  const name=normalize(label).replace(/^(?:the |button |field )/,'')
  const available=controls.filter(c=>!editable||c.editable)
  const byName=available.filter(c=>normalize(c.name)===name)
  const numbered=name.replace(/^(number |control )(one|two|three|four|five|six|seven|eight|nine|ten)$/,(_,prefix,word)=>prefix+('zero one two three four five six seven eight nine ten'.split(' ').indexOf(word)))
  const n=/^(?:number |control |#)(\d+)$/.exec(numbered)
  const matches=n ? available.filter(c=>c.id===Number(n[1])) : byName.length ? byName :
    available.filter(c=>normalize(c.name+' '+c.kind)===name || (c.editable && normalize(c.name+' field')===name))
  if(matches.length!==1) throw Error('Choose a unique control for “'+label+'”. Try “click number 3”.')
  return matches[0]
}

function instructions(text,controls) {
  const segments=text.trim().replace(/^(?:hey )?yuri[ ,]+/i,'').replace(/^(?:please |can you |could you )/i,'')
    .replace(/^(?:task|automate|help me)[:, ]+/i,'')
    .split(/\s*(?:;|,?\s+(?:and then|then|and)\s+(?=(?:click|press|select|hit|type|enter|put|write|move|point)\b))\s*/i)
  if(segments.length>8) throw Error('Use at most eight actions at once.')
  const steps=[]
  let last
  for(const sentence of segments) {
    const click=sentence.match(/^(click|press|select|hit|move(?: the (?:mouse|pointer))? to|point (?:at|to)) (?:on )?(.+)$/i)
    const fill=sentence.match(/^fill (?:in |out )?(.+?) with (.+)$/i)
    const type=fill ? [sentence,fill[2],fill[1]] : sentence.match(/^(?:type|enter|put|write)\s+(.{1,500}?)(?: (?:in|into) (.+))?$/i)
    if(click) {
      last=pick(controls,click[2])
      steps.push({op:/^(click|press|select|hit)$/i.test(click[1])?'click':'move',id:last.id})
    } else if(type) {
      const fields=controls.filter(c=>c.editable)
      const field=type[2] ? pick(controls,type[2],true) : last?.editable ? last : fields.length===1 ? fields[0] : null
      if(!field) throw Error('Say which field to type into.')
      steps.push({op:'type',id:field.id,text:type[1].replace(/^["“](.*)["”]$/,'$1')})
      last=field
    } else return null
  }
  return steps
}
function validate(steps,controls) {
  if(!Array.isArray(steps) || steps.length<1 || steps.length>8) throw Error('I need one to eight steps.')
  return steps.map(step=>{
    const target=controls.find(c=>c.id===step?.id)
    if(!target || !['move','click','type'].includes(step.op)) throw Error('The plan contains an unknown target or action.')
    const out={op:step.op,key:target.key,name:target.name,id:target.id}
    if(step.op==='type'){
      if(!target.editable || typeof step.text!=='string' || !step.text.trim() || step.text.length>500 ||
          /[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(step.text)) throw Error('Choose a text field and use one line of plain text.')
      out.text=step.text
    }
    return out
  })
}
const navigation=['go back','go forward','next tab','previous tab','scroll down','scroll up']
async function browseOnce(text,choose,signal,invoke=native){
  if(!navigation.includes(text))throw Error('Unsupported browser action.')
  signal.throwIfAborted()
  const {windows}=await invoke({op:'browsers'},signal)
  signal.throwIfAborted()
  if(!windows.length)throw Error('Open a regular Firefox, Brave or Chrome window and try again.')
  if(windows.length>6)throw Error('Share a specific browser window in Yuri or minimize other browser windows.')
  const index=await choose(windows.map(w=>w.browser+' · '+w.title))
  if(!Number.isInteger(index)||index<0||index>=windows.length)return false
  signal.throwIfAborted()
  await invoke({...windows[index],op:'browser',text},signal)
  return true
}
function session(invoke=native) {
  let windows=new Map(), target, snapshot, abort=new AbortController(), running=false
  function reset() {
    abort.abort()
    abort=new AbortController()
    target=snapshot=null
    windows.clear()
  }
  const list=async()=>{
    reset()
    const signal=abort.signal
    const result=await invoke({op:'list'},signal)
    signal.throwIfAborted()
    return result.windows.map(w=>{
      const token=randomUUID()
      windows.set(token,w)
      return {token,title:w.title}
    })
  }
  const scan=async token=>{
    if(running) throw Error('Wait for this task to finish.')
    if(token) target=windows.get(token)
    if(!target) throw Error('Choose a window to share first.')
    const signal=abort.signal, selected=target
    snapshot=null
    const res=await invoke({...selected,op:'scan'},signal)
    signal.throwIfAborted()
    if(selected!==target) throw Error('Window changed.')
    snapshot={id:randomUUID(),title:target.title,at:Date.now(),controls:res.controls.map((c,i)=>({...c,id:i+1}))}
    return {...snapshot,image:res.image,controls:snapshot.controls.map(({key,...c})=>c)}
  }
  const execute=async(id,steps,approve,progress)=>{
    if(running || !snapshot || snapshot.id!==id || Date.now()-snapshot.at>120000) throw Error('Refresh this window and try again.')
    const checked=validate(steps,snapshot.controls), signal=abort.signal
    const selected=target
    running=true
    try {
      if(!await approve(selected.title,checked)) return {cancelled:true}
      signal.throwIfAborted()
      if(snapshot?.id!==id || Date.now()-snapshot.at>120000) throw Error('Refresh the window before acting.')
      snapshot=null
      for(const [index,action] of checked.entries()) {
        signal.throwIfAborted()
        progress(index)
        const {op,key,text}=action
        await invoke({...selected,op,key,text,activate:index===0},signal)
      }
      signal.throwIfAborted()
      return {completed:checked.length}
    } finally { running=false }
  }
  function labels() {
    const names=snapshot?.controls.map(c=>c.name).filter(name=>/^[a-z][a-z ]{0,35}$/i.test(name)) || []
    const numbers='one two three four five six seven eight nine ten'.split(' ').slice(0,snapshot?.controls.length || 0)
    return [...new Set([...names,...numbers.map(n=>'number '+n)])].flatMap(name=>['click '+name,'move to '+name])
  }
  async function browse(text,confirm){
    const t=target,signal=abort.signal
    if(!t||!navigation.includes(text))throw Error('Share a browser window first.')
    if(!await confirm(t.title,text))return false
    signal.throwIfAborted()
    if(t!==target)throw Error('Share the browser again.')
    snapshot=null
    await invoke({...t,op:'browser',text},signal)
    return true
  }
  return {list,scan,execute,browse,reset,labels,resolve:token=>windows.get(token)}
}
module.exports={browseOnce,session,validate,instructions,native}
