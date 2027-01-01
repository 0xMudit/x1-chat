// Shared by Windows and the Android browser companion. No account, relay or network calls.
export type Transfer={title:string;messages:{role:'user'|'assistant';content:string}[];notes:string[];prefs?:{font:number;compact:boolean}}
const codec=new TextEncoder()
const header=codec.encode('X1S1')
export function validateTransfer(v:Transfer):Transfer{
 if(!v||typeof v.title!=='string'||!v.title.trim()||v.title.length>200||!Array.isArray(v.messages)||!v.messages.length||v.messages.length>500||!Array.isArray(v.notes)||v.notes.length>24)throw Error('Invalid transfer')
 const messages=v.messages.map(m=>{
  if(!m||!['assistant','user'].includes(m.role)||typeof m.content!=='string'||m.content.length>100000)throw Error('Invalid message')
  return {role:m.role,content:m.content}
 })
 if(v.notes.some(t=>typeof t!=='string'||!t.trim()||t.length>240||/[\r\n<>]/.test(t)))throw Error('Invalid memory')
 const p=v.prefs
 if(p&&(!Number.isInteger(p.font)||p.font<12||p.font>24||typeof p.compact!=='boolean'))throw Error('Invalid preferences')
 return {title:v.title,messages,notes:v.notes,...(p?{prefs:{font:p.font,compact:p.compact}}:{})}
}
async function key(password:string,salt:Uint8Array<ArrayBuffer>){
 if(password.trim().length<12||password.length>256)throw Error('Use 12 to 256 characters')
 const raw=await crypto.subtle.importKey('raw',codec.encode(password),'PBKDF2',false,['deriveKey'])
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},raw,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
export async function seal(data:Transfer,password:string){
 const bytes=codec.encode(JSON.stringify(validateTransfer(data)))
 if(bytes.length>4000000)throw Error('Choose a shorter conversation.')
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12))
 const box=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:header},await key(password,salt),bytes)
 return new Blob([header,salt,iv,box],{type:'application/octet-stream'})
}
export async function unseal(file:Blob,password:string){
 if(file.size>4000048||file.size<49)throw Error('Invalid size')
 const b=new Uint8Array(await file.arrayBuffer())
 if(!header.every((v,i)=>b[i]===v))throw Error('Unknown version')
 const out=await crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(20,32),additionalData:header},await key(password,b.slice(4,20)),b.slice(32))
 return validateTransfer(JSON.parse(new TextDecoder().decode(out)))
}
export async function exportFile(data:Transfer,password:string){
 const file=await seal(data,password)
 const a=document.createElement('a')
 a.href=URL.createObjectURL(file);a.download='X1-'+Date.now()+'.x1sync';a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
