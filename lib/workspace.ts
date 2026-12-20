import {create} from 'zustand'
export const defaults={
 drafts:{} as Record<string,string>,folders:{} as Record<string,string>,pins:{} as Record<string,boolean>,notes:{} as Record<string,string>,
 voice:'Yuri',speed:1,device:'',chime:true,barge:false, font:16, calm:false, contrast:false, flows:{} as Record<string,string>, templates:[] as string[],prompts:{} as Record<string,string>,mode:'Balanced',idle:0
}
export type Desk=typeof defaults
export const useDesk=create<Desk>(()=>({...defaults}))
let queued=Promise.resolve(),ready=false,timer:ReturnType<typeof setTimeout>
export async function fetchDesk(){
 const r=await fetch('/api/workspace')
 if(!r.ok)throw Error('Settings unavailable')
 const v=await r.json()
 const init={...defaults}
 for(const k of Object.keys(defaults) as (keyof Desk)[]){
   if(v[k]!=null&&typeof v[k]===typeof defaults[k]&&Array.isArray(v[k])===Array.isArray(defaults[k]))Object.assign(init,{[k]:v[k]})
 }
 useDesk.setState(init);ready=true
}
export function saveDesk(patch:Partial<Desk>,delay=0){
 useDesk.setState(patch)
 clearTimeout(timer)
 const flush=()=>{
  if(!ready)return
  const body=JSON.stringify(useDesk.getState())
  queued=queued.then(async()=>{
    const res=await fetch('/api/workspace',{method:'PUT',headers:{'Content-Type':'application/json'},body,keepalive:body.length<20000})
    if(!res.ok)throw Error('Cannot save')
  }).catch(()=>{window.dispatchEvent(new Event('x1-save-error'))})
 }
 if(delay)timer=setTimeout(flush,delay)
 else flush()
}
export function draft(id:string,text:string){
 if(id.startsWith('temp-'))return
 const drafts={...useDesk.getState().drafts}
 if(text)drafts[id]=text.slice(0,100000)
 else delete drafts[id]
 saveDesk({drafts},text?160:0)
}
export function forget(id:string){
 const d=useDesk.getState(),folders={...d.folders},pins={...d.pins},drafts={...d.drafts}
 delete folders[id];delete drafts[id]
 for(const k in pins)if(k.startsWith(id+'/'))delete pins[k]
 saveDesk({folders,pins,drafts})
}
