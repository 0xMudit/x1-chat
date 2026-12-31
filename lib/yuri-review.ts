// Corrections always create drafts. Never replay a previous action.
export function correction(previous:string,command:string){
 const m=/^(?:no[, ]+)?(?:i meant|correction|actually|mera matlab)[,: ]+(.+?)\s*$/i.exec(command)
 if(!m)return
 const value=m[1].replace(/[.!]$/,'').trim()
 const time=/\b(today|tomorrow|tonight|yesterday|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/gi
 if(previous&&previous.match(time)?.length===1&&new RegExp('^(?:'+time.source+')$','i').test(value))
   return previous.replace(time,()=>value)
 return value
}
export function addRequest(list:string[],text:string){
 const s=text.trim()
 if(!s||s.length>1000||list.length>=6||list.includes(s))return list
 return [...list,s]
}
