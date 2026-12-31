// Pure parser shared by the composer and main process. Never accept a plan over IPC.
const folders=['documents','downloads','desktop','pictures','music','videos']
const programs=['calculator','paint','file explorer','notepad']
const fileTypes={pdf:['pdf'],document:['pdf','doc','docx','txt','rtf','odt'],image:['jpg','jpeg','png','gif','webp','bmp','heic'],photo:['jpg','jpeg','png','heic'],video:['mp4','avi','webm','mov','mkv'],zip:['zip'],file:[]}
const help='Try “Find PDFs over 10 MB in Documents”, “Open Calculator then open Downloads”, or “Buy me running shoes under ₹3000”.'
function files(s) {
  if(!/^(?:go to|look in|check|search|show|list|tell|scan|find|which|what|how many|count|give me|in|my)\b/i.test(s))return
  const dirs=[...s.matchAll(/\b(documents|downloads|desktop|pictures|music|videos)\b/gi)]
  if(dirs.length>1 && /^(videos|documents)$/i.test(dirs[0][0]) && /\b(?:in|from) (?:my |the )?/i.test(s.slice(dirs[0].index+dirs[0][0].length)))dirs.shift()
  const type=/\b(pdf|document|image|photo|video|zip|file)s?\b/i.exec(dirs.length?s.slice(0,dirs[0].index)+' '+s.slice(dirs[0].index+dirs[0][0].length):s)
  if(!dirs.length || !type)return
  const [dir]=dirs
  const folder=dir[0].toLowerCase()
  const filters=[...s.matchAll(/\b(more than|larger than|bigger than|above|greater than|over|at least|under|smaller than|less than|below|at most)\s*(?:size of\s+)?(\d+(?:\.\d+)?)\s*(bytes?|kb|mb|gb|kib|mib|gib|kilobytes?|megabytes?|gigabytes?)\b/gi)]
  if(dirs.length!==1 || filters.length>1 || /[\\/]|[<>]|(?:\d|than|over|under|above|below|between|at least|at most)\b/i.test(s.replace(filters[0]?.[0]||'','')) ||
     /\b(?:delete|move|copy|email|upload|remove|send|rename|open|transfer|compress|except|not|without|named|containing|modified|created|last|today|yesterday)\b/i.test(s))return {error:'Specify one folder and file type, with an optional size. '+help}
  const [,op='',n,unit]=filters[0]||[]
  const factor=unit?({k:1,m:2,g:3}[unit[0].toLowerCase()]||0):0
  const bytes=n?Number(n)*(/ib$/i.test(unit)?1024:1000)**factor:0
  if(!Number.isFinite(bytes)||bytes>Number.MAX_SAFE_INTEGER)return {error:'Use a smaller size filter.'}
  const compare=/at least/i.test(op)?'ge':/at most/i.test(op)?'le':/below|less|smaller|under/i.test(op)?'lt':op?'gt':'ge'
  return {scope:'files',folder,fileType:type[1].toLowerCase(),extensions:fileTypes[type[1].toLowerCase()],compare,bytes,filter:filters[0]?.[0]||''}
}
function single(s){
  const lower=s.toLowerCase()
  const target=/^(?:open|launch|start|show) (?:my |the )?(.+?)(?: folder)?$/.exec(lower)?.[1]
  if(programs.includes(target)||folders.includes(target))return {scope:'apps',target}
  const shopping=/^(?:(?:go online|open (?:my |the )?(?:default )?browser|open amazon) (?:and |to )?)?(?:buy|shop for|order|purchase) (?:me )?(?:a |an )?(.+)$/i.exec(s)
  const search=/^(?:search the web for|search online for|google|search for|look up) (.+)$/i.exec(s)
  if(shopping||search){
    const amazon=/^open amazon | (?:on|from) amazon$/i.test(s)
    const q=(shopping||search)[1].replace(/ (?:on|from) amazon$/i,'').trim()
    if(!q||q.length>180||/[@\\]|:\/\/|\b(?:password|passcode|credit card|token|api key|cvv|otp|pay with|checkout|my documents|send|upload)\b|\d{10}/i.test(q))return {error:'Use a short public search without private details.'}
    const url=new URL(amazon?'https://www.amazon.com/s':'https://www.google.com/search')
    url.searchParams.set(amazon?'k':'q',q)
    if(shopping&&!amazon)url.searchParams.set('tbm','shop')
    return {scope:'web',url:url.href,shopping:!!shopping}
  }
  return files(s)
}
// Reserve a leading @mention for the built-in agent even when no plugin is enabled.
// Never interpret email addresses, quoted examples or another plugin's text as PC commands.
const mention=/^@napole[ao]n(?=$|[\s,:])[ ,:\t]*/i
function plan(text){
  if(typeof text!=='string')return
  const input=text.trim()
  const match=mention.exec(input)
  if(!match){
    if(/(?:^|\s)@napole[ao]n(?=$|[\s,:])/i.test(input) && /(?:^|\s)@[\w-]+/.test(input.replace(/@napole[ao]n(?=$|[\s,:])/i,'')))
      return {error:'Send Napolean and other plugin requests in separate messages.'}
    return direct(text)
  }
  const goal=input.slice(match[0].length).trim()
  if(!goal)return {error:'Describe a task after @Napolean. '+help}
  if(goal.length>480||/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(goal))return {error:'Use one line with up to 480 characters for a Napolean task.'}
  if(/(?:^|\s)@[\w-]+/.test(goal))return {error:'Send Napolean and other plugin requests in separate messages.'}
  if(/\b(?:erase|delete|uninstall|shutdown|reboot|format disk|powershell|cmd|terminal|checkout|pay|place order|password|passcode|card number|credit card|security code|api key|otp|cvv|transfer money)\b/i.test(goal))
    return {error:'Handle sensitive or destructive actions yourself. Napolean can find files or open shopping results.'}
  const action=goal.replace(/^(?:i (?:want|need) you to|could you please|would you please|please)\s+/i,'')
    .replace(/^(?:bring up|pull up|fire up)\s+/i,'open ')
    .replace(/^(?:look for|locate|track down)\s+/i,'find ')
    .replace(/^(?:search google for|search the internet for)\s+/i,'search the web for ')
    .replace(/^(?:can i see|could i see|please show me|can you show me) /i,'show ')
    .replace(/^(?:get|have) (.+?) ready(?: for .*)?$/i,'open $1')
  const apps=/^(?:open|start|launch) (.+)$/i.exec(action)?.[1]?.split(/\s*(?:,|\band\b|&)\s*/i)
  if(apps && apps.length>1 && apps.length<=4){
    const targets=apps.map(name=>single('open '+name))
    if(targets.every(step=>step?.scope==='apps'))return {steps:targets}
  }
  const known=direct('/napolean '+action)
  if(known?.steps || known?.error!==help)return known
  return {goal,steps:undefined}
}
function direct(text){
  if(typeof text!=='string')return
  if(text.length>1500)return /^\s*\/?napole[ao]n\b/i.test(text)?{error:help}:undefined
  const stripped=text.trim().replace(/^(?:hey )?yuri[ ,]+/i,'')
  const prefix=/^(?:hey )?\/?napole[ao]n(?=$|[ ,:])[ ,:]*/i.exec(stripped)
  const raw=stripped.slice(prefix?.[0].length||0).replace(/^(?:(?:please|can you|could you|would you) )+/i,'').replace(/[.?!]+$/,'')
  const s=raw.replace(/ +/g,' ').replace(/\bdocumets\b/i,'documents')
  const automatic=/^(?:(?:go online|open (?:my |the )?(?:default )?browser|open amazon) (?:and |to )?)?(?:buy|shop for|purchase) (?:me |a |an )/i.test(s) ||
    /^(?:open|launch|start) (?:my |the )?(?:calculator|paint|file explorer|notepad|documents|downloads|desktop|pictures|music|videos)(?: folder)?(?: then |$)/i.test(s) ||
    (/^(?:go to|look in|check|search|show|list|tell|scan|find|which|what|how many|count|give me|in)\b/i.test(s) && /\b(?:documents|desktop|downloads|pictures|music|videos)\b/i.test(s) && /\b(?:pdf|image|photo|video|file|zip)s?\b/i.test(s))
  const pcTask=/^(?:(?:open|launch) (?:notepad|calculator) (?:and |then |to )|copy .+ from .+ (?:to|into) .+|(?:type|write|enter) .+ (?:into|in) notepad$)/i.test(s)
  if(!prefix&&!automatic&&!pcTask)return
  if(!s||s.length>480||/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(raw))return {error:help}
  if(prefix && /^(?:browser task|web task|continue browser|close task browser|shared apps?)[ ,:]/i.test(s+' ')){
    if(/\b(?:pay|buy|order|purchase|checkout|password|bank|card number|captcha|pin|delete|remove account|transfer money|security code)\b/i.test(s))return {error:'Complete payment, sign-in and sensitive steps yourself.'}
    const shared=/^shared apps?[ ,:]+/i.exec(s)
    return {steps:[shared?{scope:'apps',delegate:'shared',instruction:s.slice(shared[0].length)}:{scope:'web',delegate:'browser',instruction:s}]}
  }
  if(prefix && /\b(?:pay|checkout|place order|password|pin|bank account|card number|cvv|otp)\b/i.test(s))return {error:'Complete payment and sign-in yourself.'}
  if(prefix && /^(?:open|visit|go to|navigate to) (?:https?:\/\/|[\w-]+\.[a-z]{2,})/i.test(s))
    return {steps:[{scope:'web',delegate:'browser',instruction:'browser task '+s}]}
  const steps=s.split(/,? (?:and )?then /i).map(single)
  if(steps.length===2 && steps[0]?.scope==='files' && / then (?:save|export) (?:the )?(?:list|results|report)(?: (?:in|to) downloads)?$/i.test(s))
    return {steps:[{...steps[0],report:true}]}
  if(steps.some(x=>!x) && (prefix||pcTask) &&
      /^(?:open|launch|copy|type|enter|write|in|on|using|focus|switch to|move|describe|summarize|fill|select|click|press|wait for|read|use|put|transfer|draft|paste)\b/i.test(s) &&
      !steps.some(x=>x?.scope==='web'||x?.scope==='files'||x?.error) &&
      !/\b(?:cmd|powershell|terminal|password|bank|checkout|credit card|purchase|download|install|delete|shutdown|restart)\b/i.test(s))
    return {steps:[{scope:'apps',delegate:'pc',instruction:s.replace(/^(open|launch) (notepad|calculator) (?:to |and )(?=type |write |enter |press |click )/i,'$1 $2 then ')}]}
  if(steps.length>4 || steps.some(x=>!x))return {error:help}
  const invalid=steps.find(x=>x.error)
  if(invalid)return {error:invalid.error}
  if(steps.length>1 && steps.some(x=>x.scope==='web'))return {error:'Send web searches separately. File results stay on this PC.'}
  return {steps}
}
module.exports={plan,help}
