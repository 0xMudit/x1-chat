// Parse user input only. Website content is never an instruction or a script.
const {isIP}=require('node:net')
const browsers={firefox:'Firefox',brave:'Brave',chrome:'Chrome'}
const fixed=['compare tabs','compare prices','read tabs','extract table','save table','scroll down','scroll up','go back','go forward','next tab','previous tab','press enter','read page','summarize','save notes','list links','list controls']
const unsafe=/[\x00-\x08\x0b-\x1f\x7f\u202a-\u202e\u2066-\u2069]/
function address(value){
  let raw=value.trim().replace(/^(?:the )?(google|wikipedia|youtube|github)$/i,(_,n)=>'www.'+n.toLowerCase()+(n.toLowerCase()==='wikipedia'?'.org':'.com'))
  raw=raw.replace(/^([a-z0-9.-]+) dot (com|org|net|edu|io|gov|in)$/i,'$1.$2')
  if(!/^https?:\/\//i.test(raw))raw='https://'+raw
  let u
  try{u=new URL(raw)}catch{}
  const host=u?.hostname.replace(/\.$/,'')
  if(!host||!host.includes('.')||isIP(host)||host.includes(':')||/\.(?:local|localhost|internal|lan|home|onion)$/i.test(host)||
     /[\s\\]|[\u0000-\u001f]/.test(raw)||u.port||u.username||u.password||unsafe.test(raw)||raw.length>2048)
    throw Error('Use a public web address without login details or a custom port.')
  return u.href
}
function clean(s){
  return s.trim().replace(/^(?:"(.*)"|“(.*)”|'(.*)')$/,(_,a,b,c)=>a??b??c)
}
function parseStep(line){
  const s=line.trim().replace(/^(?:and |please )/i,'').replace(/[.!]$/,'')
  const key=s.toLowerCase()
  if(/^(?:summari[sz]e|compare|read) (?:the |all |open )*(?:browser )?tabs$/i.test(s))return {op:key.startsWith('read')?'read tabs':'compare tabs'}
  if(/^(?:compare|check) prices(?: across tabs)?$/i.test(s))return {op:'compare prices'}
  if(/^(?:extract|read|save|download|export) (?:the |first )*table(?: (?:to|as) (?:excel|csv))?$/i.test(s))return {op:/^(save|download|export)/i.test(s)?'save table':'extract table'}
  if(fixed.includes(key))return {op:key}
  if(/^(?:read|extract|copy)(?: the| this)?(?: page| text| article| page text)?$/i.test(s))return {op:'read page'}
  if(/^(?:summari[sz]e|give me a summary of)(?: (?:the |this )?(?:article|page|it|results|text))?$/i.test(s))return {op:'summarize'}
  if(/^(?:save|download|take|make)(?: the| some| these| my)? (?:study )?(?:notes|summary|page text)(?: to downloads)?$/i.test(s))return {op:'save notes'}
  if(/^(?:show|list)(?: the| all)? (controls|links|buttons|fields)$/i.test(s))return {op:/links$/i.test(s)?'list links':'list controls'}
  let m
  if((m=s.match(/^(open in (?:a )?new tab|new tab|open|visit|go to|navigate to|browse to|load)\s+(.+)$/i))){
    if(/^(?:the )?(first|second|third|fourth|fifth|\d+)(?:st|nd|rd|th)? (?:search )?(result|link)$/i.test(m[2]))return parseStep('click '+m[2])
    if(/^open$/i.test(m[1])&&!/[.:]| dot /i.test(m[2])&&!/^(?:google|wikipedia|youtube|github)$/i.test(m[2]))return {op:'click',label:clean(m[2])}
    return {op:/tab/i.test(m[1])?'new tab':'open',url:address(clean(m[2]))}
  }
  if((m=s.match(/^(?:google|search google(?: for)?|search the web for)\s+(.+)$/i)))
    return {op:'open',url:'https://www.google.com/search?q='+encodeURIComponent(clean(m[1]))}
  if((m=s.match(/^(?:search(?: (?:this|the) (?:site|page|website))? (?:for )?)(.+)$/i)))return {op:'search',value:clean(m[1])}
  if((m=s.match(/^(?:type|enter|write|put)\s+(.+?)\s+(?:into|in|inside)\s+(.+)$/i)))return {op:'fill',label:clean(m[2]),value:clean(m[1])}
  if((m=s.match(/^fill(?: in)?\s+(.+?)\s+(?:with|using)\s+(.+)$/i)))return {op:'fill',label:clean(m[1]),value:clean(m[2])}
  if((m=s.match(/^(?:choose|select)\s+(.+?)\s+(?:from|in)\s+(.+)$/i)))return {op:'select',label:clean(m[2]),value:clean(m[1])}
  if((m=s.match(/^(?:click|follow|tap|press)(?: on)? (?:the )?(first|second|third|fourth|fifth|\d+)(?:st|nd|rd|th)? (?:search )?(link|result)$/i))){
    const index=Number(m[1])||['first','second','third','fourth','fifth'].indexOf(m[1].toLowerCase())+1
    if(index<1||index>20)throw Error('Choose a link between 1 and 20.')
    return {op:'click',index,results:m[2].toLowerCase()==='result'}
  }
  if((m=s.match(/^(click|press|tap|follow|check|uncheck|hover over|wait for|find|read|extract)(?: on)? (.+)$/i))){
    const kind=m[1].toLowerCase()
    return {op:({press:'click',tap:'click',follow:'click','hover over':'hover',extract:'read'})[kind]||kind,label:clean(m[2])}
  }
  throw Error('I could not match a step. Separate actions with “then” and use the labels shown on the page.')
}
function request(text){
  if(typeof text!=='string'||!text.trim())return
  let s=text.trim().replace(/^(?:hey[ ,]+)?yuri[, ]+/i,'').replace(/^(?:please |can you |could you )/i,'')
  const prefix=s.match(/^(?:run (?:a )?)?(browser task|web task|continue browser|continue web task|close task browser|close browser task)\b[: ,]*/i)
  if(prefix)s=s.slice(prefix[0].length).replace(/^(?:and then|and|then) /i,'')
  const start=s.match(/^(?:(?:use|using|in|on|open|launch|start) )?(?:google |mozilla )?(firefox|brave|chrome)(?: browser)?[ ,:]+(?:(?:and then|then|and|to) )?/i)
  if(start)s=s.slice(start[0].length)
  const end=s.match(/ (?:in|using|with|on) (?:google |mozilla )?(firefox|brave|chrome)(?: browser)?[.!]?$/i)
  if(end)s=s.slice(0,-end[0].length)
  if(!prefix&&!/^(?:(?:go to|open|visit|navigate to|browse to|load) (?:https?:\/\/|(?:[\w-]+\.)+[a-z]{2,}\b)|(?:go to|open|visit|search|google|navigate to|browse to) .+?(?: then | and (?:click|type|fill|read|summarize|select|press|scroll|search for|open the first)))/i.test(s))return
  if(!prefix&&require('./research.cjs').parse(text)?.notes&&!/\b(?:click|press|select|type|first result|summarize)\b/i.test(text))return
  if(/\b(?:password|passcode|credit card|card number|one.time.code|bank account|social security|verification code|api key|captcha)\b/i.test(text))throw Error('Keep passwords, security codes and payment details out of browser requests.')
  if(text.length>1000||unsafe.test(text))throw Error('Use up to 1,000 characters of plain text.')
  if(start&&end&&start[1].toLowerCase()!==end[1].toLowerCase())throw Error('Choose one browser per task.')
  const mode=prefix?.[1].toLowerCase()||''
  if(mode.startsWith('close'))return {close:true}
  const browser=browsers[(start||end)?.[1].toLowerCase()]
  const resume=mode.startsWith('continue')
  return {browser,resume,goal:s,explicit:!!prefix}
}
function steps(req){
  // Preserve literal separators inside quoted form values.
  const values=[]
  const encoded=req.goal.replace(/"[^"\n]*"|“[^”\n]*”/g,str=>'\x01'+(values.push(str)-1)+'\x01')
  const lines=encoded.split(/(?:\s*[,;]?\s+(?:and )?then\s+|\s*;\s*|\n+|,?\s+and\s+(?=(?:go to|open|click|press|type|search|summari[sz]e|fill|scroll|download|save|check|select|read|wait for|extract|list)\b))/i)
  const plan=lines.map(x=>parseStep(x.replace(/\x01(\d+)\x01/g,(_,i)=>values[i])))
  if(!req.resume&&plan[0]?.op==='search')plan[0]={op:'open',url:'https://www.google.com/search?q='+encodeURIComponent(plan[0].value)}
  if(!req.resume&&plan[0]?.op!=='open')throw Error('Start with “open example.org” or use “Continue browser” for a previous task.')
  if(plan.length>12||plan.some(x=>x.value!==undefined&&(!x.value||x.value.length>500)||x.label!==undefined&&(!x.label||x.label.length>150)))throw Error('Use up to 12 steps, short field labels and values under 500 characters.')
  return plan
}
function describe(s){
  return [s.op,s.url,s.label,s.index&&(s.results?'result ':'link ')+s.index,s.value&&'“'+s.value+'”'].filter(Boolean).join(' · ')
}
module.exports={address,parseStep,request,steps,describe}
