import {recordRequest,tokens} from './usage'
import {create} from 'zustand'
export type ApiModel={id:string;provider:string;model:string;host:string;remember?:boolean}
export type ApiInput={op:'add'|'remove'|'list'|'discover'|'select'|'discard';remember?:boolean;stream?:boolean;format?:string;auth?:string; id?:string;provider?:string;model?:string;url?:string;key?:string}
export const useApi=create<{items:ApiModel[];selected?:ApiModel}>(()=>({items:[]}))
export function selectApi(selected?:ApiModel){
  useApi.setState({selected})
}
export function activeApi(chat?:string|null){
  return chat?.startsWith('temp-')?undefined:useApi.getState().selected
}
type Turn={role:string;content:string}
// Never silently attach pre-existing local conversations or tool responses to an API request.
const origins=new WeakMap<Turn,string>()
// Message writes replace the optimistic id asynchronously. Preserve provenance
// for that exact copy only. Content edits and imported chats have no API origin.
export function withServerId<T extends Turn>(turn:T,id:string){
  const copy={...turn,id}
  const source=origins.get(turn)
  if(source)origins.set(copy,source)
  return copy
}
export function apiInput(model:ApiModel,history:Turn[],prompt:string,instruction?:string){
  const turns:Turn[]=[]
  for(let i=history.length-1;i>0 && turns.length<10;i-=2){
    const answer=history[i],user=history[i-1]
    if(answer.role!=='assistant'||user.role!=='user'||origins.get(user)!==model.id||origins.get(answer)!==model.id)break
    turns.unshift({role:'user',content:user.content},{role:'assistant',content:answer.content})
  }
  if(instruction)turns.unshift({role:'system',content:instruction})
  return [...turns,{role:'user',content:prompt}]
}
export function canRetryApi(model:ApiModel,messages:Turn[]){
  return messages.length>=2 && messages.slice(-2).every(turn=>origins.get(turn)===model.id)
}
export function markPair(model:ApiModel,messages:Turn[]){
  for(const turn of messages.slice(-2))origins.set(turn,model.id)
}
export async function askApi(model:ApiModel,messages:Turn[],signal:AbortSignal,onText?:(delta:string)=>void){
  const api=window.yuri
  if(!api?.apiChat)throw Error('API models require the updated desktop app.')
  const request=crypto.randomUUID()
  const stop=()=>void api.apiCancel(request)
  signal.throwIfAborted()
  const finish=recordRequest(messages.reduce((sum,m)=>sum+tokens(m.content),0))
  let reply=''
  const off=api.onApiDelta?.(e=>{if(e.request===request&&!signal.aborted){reply+=e.delta;onText?.(e.delta)}})
  signal.addEventListener('abort',stop,{once:true})
  try{
    const result=await api.apiChat({id:model.id,request,messages})
    signal.throwIfAborted()
    if(!result.text)throw Error(result.error||'No text returned.')
    reply=result.text
    return result.text
  }finally{finish(reply);if(typeof off==='function')off();signal.removeEventListener('abort',stop)}
}
