import {create} from 'zustand'
import type {Library} from '@/components/ModelPicker'

export function pickLocal(info:Library, prompt:string, image:boolean){
  const installed=info.rows.filter(m=>m.cached&&!m.reason).sort((a,b)=>a.bytes-b.bytes)
  if(image)return installed.find(m=>m.vision)
  const complex=prompt.length>500 || /\b(code|debug|function|reason|compare|analyse|analyze|proof|solve|review|python|javascript|algorithm|architecture|explain|plan|research)\b/i.test(prompt)
  if(!complex)return installed[0]
  return installed.find(m=>m.id===info.recommended) || installed.filter(m=>m.ram<=16).at(-1) || installed[0]
}

export function addTab(ids:string[],id:string){
  if(!id||id.startsWith('temp-')||ids.includes(id))return ids
  return [...ids,id].slice(-8)
}
type Waiting=Record<string,string[]>
export const useOutbox=create<Waiting>(()=>({}))
export function enqueue(id:string,text:string){
  const pending=useOutbox.getState()[id]||[]
  if(!id || id.startsWith('temp-') || !text.trim() || pending.length>=5 || text.length>8000 || /^(?:\/|@)|\s@/.test(text.trim()))return false
  useOutbox.setState({[id]:[...pending,text]})
  return true
}
export function removeQueued(id:string,index?:number){
  const all={...useOutbox.getState()}
  const left=all[id]?.filter((_,i)=>index!==undefined&&i!==index)
  if(left?.length)all[id]=left
  else delete all[id]
  useOutbox.setState(all,true)
}
