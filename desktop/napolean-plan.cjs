// Pure parser shared by the composer and main process. Never accept a plan over IPC.
const folders=['documents','downloads','desktop','pictures','music','videos']
const programs=['calculator','paint','file explorer','notepad']
const fileTypes={pdf:['pdf'],document:['pdf','doc','docx','txt','rtf','odt'],image:['jpg','jpeg','png','gif','webp','bmp','heic'],photo:['jpg','jpeg','png','heic'],video:['mp4','avi','webm','mov','mkv'],zip:['zip'],file:[]}
const help='Try “Find PDFs over 10 MB in Documents”, “Open Calculator then open Downloads”, or “Buy me running shoes under ₹3000”.'
function files(s) {
  if(!/^(?:go to|look in|check|search|show|list|tell|scan|find|which|what|how many|count|give me|in|my)\b/i.test(s))return
  const dirs=[...s.matchAll(/\b(documents|downloads|desktop|pictures|music|videos)\b/gi)]
  const type=/\b(pdf|document|image|photo|video|zip|file)s?\b/i.exec(s.replace(/\b(?:in|from|to|check|scan|search) (?:my |the )?(?:documents|videos)\b/ig,''))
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
  return {scope:'files',folder,extensions:fileTypes[type[1].toLowerCase()],compare,bytes,filter:filters[0]?.[0]||''}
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
function plan(text){
  if(typeof text!=='string')return
  const stripped=text.trim().replace(/^(?:hey )?yuri[ ,]+/i,'')
  const prefix=/^(?:hey )?\/?napole[ao]n(?=$|[ ,:])[ ,:]*/i.exec(stripped)
  const raw=stripped.slice(prefix?.[0].length||0).replace(/^(?:(?:please|can you|could you|would you) )+/i,'').replace(/[.?!]+$/,'')
  const s=raw.replace(/ +/g,' ').replace(/\bdocumets\b/i,'documents')
  const automatic=/^(?:(?:go online|open (?:my |the )?(?:default )?browser|open amazon) (?:and |to )?)?(?:buy|shop for|purchase) (?:me |a |an )/i.test(s) ||
    /^(?:open|launch|start) (?:my |the )?(?:calculator|paint|file explorer|notepad|documents|downloads|desktop|pictures|music|videos)(?: folder)?(?: then |$)/i.test(s) ||
    (/^(?:go to|look in|check|search|show|list|tell|scan|find|which|what|how many|count|give me|in)\b/i.test(s) && /\b(?:documents|desktop|downloads|pictures|music|videos)\b/i.test(s) && /\b(?:pdf|image|photo|video|file|zip)s?\b/i.test(s))
  if(!prefix&&!automatic)return
  if(!s||s.length>480||/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(raw))return {error:help}
  if(prefix && /^(?:browser task|web task|continue browser|close task browser|shared apps?)[ ,:]/i.test(s+' ')){
    if(/\b(?:pay|buy|order|purchase|checkout|password|bank|card number|captcha|pin|delete|remove account|transfer money|security code)\b/i.test(s))return {error:'Complete payment, sign-in and sensitive steps yourself.'}
    const shared=/^shared apps?[ ,:]+/i.exec(s)
    return {steps:[shared?{scope:'apps',delegate:'shared',instruction:s.slice(shared[0].length)}:{scope:'web',delegate:'browser',instruction:s}]}
  }
  const steps=s.split(/,? (?:and )?then /i).map(single)
  if(steps.length>4 || steps.some(x=>!x))return {error:help}
  const invalid=steps.find(x=>x.error)
  if(invalid)return {error:invalid.error}
  if(steps.length>1 && steps.some(x=>x.scope==='web'))return {error:'Send web searches separately. File results stay on this PC.'}
  return {steps}
}
module.exports={plan,help}
