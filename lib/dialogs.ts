import {create} from 'zustand'
import type {PopupSpec} from '@/components/Popup'

type Request = {spec: PopupSpec; id:number; finish:(index:number, value:string)=>void}
export const usePopups = create<{queue:Request[]}>(()=>({queue:[]}))
let sequence = 0

function ask(spec:PopupSpec, signal?:AbortSignal) {
  return new Promise<string|null>(resolve=>{
    if(signal?.aborted || typeof window==='undefined')return resolve(null)
    const id = ++sequence
    const cancel = ()=>finish(0,'')
    function finish(index:number, value:string){
      signal?.removeEventListener('abort',cancel)
      usePopups.setState(({queue})=>({queue:queue.filter(item=>item.id!==id)}))
      resolve(index===1 ? value : null)
    }
    signal?.addEventListener('abort',cancel,{once:true})
    usePopups.setState(({queue})=>({queue:[...queue,{spec,id,finish}]}))
  })
}

export async function confirmAction(title:string, action:string, options:Omit<PopupSpec,'title'|'buttons'>={}, signal?:AbortSignal){
  return (await ask({...options,title,buttons:['Cancel',action]},signal))!==null
}
export function requestText(title:string, action:string, placeholder:string, note?:string){
  return ask({title,label:'Yuri',kind:'input',placeholder,note,buttons:['Cancel',action]})
}
export function notify(title:string, note:string){
  return ask({title,note,kind:'info',buttons:['Got it']})
}
export function confirmClearMemory(signal?:AbortSignal){
  return confirmAction('Clear local memory?', 'Clear memory', {
    kind:'danger',label:'Personalization',note:'Saved preferences, questions and learned suggestions will be removed. Your original chats will stay on this device.'
  },signal)
}
