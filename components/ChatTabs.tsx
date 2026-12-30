'use client'
import {useEffect} from 'react'
import {Plus,X} from 'lucide-react'
import {useStore} from '@/store'
import {useDesk,saveDesk,fetchDesk} from '@/lib/workspace'
import {addTab,removeQueued,useOutbox} from '@/lib/session'

export function ChatTabs(){
 const {chats,activeId,hydrated,setActiveId,replies}=useStore()
 const ids=useDesk(s=>s.tabs)
 const tabs=ids.flatMap(id=>chats.filter(c=>c.id===id))
 useEffect(()=>{
   if(!hydrated||!activeId)return
   let stale=false
   void fetchDesk().then(()=>{
     if(stale)return
     const old=useDesk.getState().tabs,next=addTab(old.filter(id=>useStore.getState().chats.some(c=>c.id===id)),activeId)
     if(old.join()!==next.join())saveDesk({tabs:next})
   }).catch(()=>{})
   return ()=>{stale=true}
 },[activeId,hydrated])
 if(activeId?.startsWith('temp-')||!tabs.length)return null
 return <nav className="flex shrink-0 items-center gap-1 overflow-x-auto border-b px-4 py-1 text-xs text-muted-foreground" aria-label="Open conversations">
  {tabs.map(c=><div key={c.id} className={'flex shrink-0 items-center rounded-lg hover:bg-secondary '+(c.id===activeId?'bg-secondary text-foreground':'')}>
   <button type="button" className="max-w-40 truncate px-2 py-1.5" aria-current={activeId===c.id?'page':undefined} title={c.title} onClick={()=>setActiveId(c.id)}>{replies[c.id]?'● ':''}{c.title}</button>
   <button type="button" className="rounded-md p-1.5 hover:bg-accent" aria-label={'Close tab '+c.title} onClick={()=>{
    const next=tabs.filter(t=>t.id!==c.id).map(t=>t.id)
    saveDesk({tabs:next})
    if(c.id===activeId)setActiveId(next.at(-1)||null)
   }}><X size={12}/></button>
  </div>)}
  <button className="rounded-md p-2 hover:bg-secondary" aria-label="Open new chat" onClick={()=>setActiveId(null)}><Plus size={14}/></button>
 </nav>
}
export function Outbox({id}:{id:string}){
 const pending=useOutbox(s=>s[id])
 if(!pending?.length)return null
 return <div className="mx-auto mb-2 max-w-[740px] rounded-xl border px-3 py-2 text-xs"><strong>Waiting for local chat · {pending.length}/5</strong>
 {pending.map((t,i)=><div key={i} className="flex items-center gap-2"><span className="flex-1 truncate">{i+1}. {t}</span>
 <button type="button" className="p-1" onClick={()=>removeQueued(id,i)}>Remove</button></div>)}</div>
}
