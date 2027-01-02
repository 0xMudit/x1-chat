'use client'
import { useRef,useState } from 'react'
import {History, WandSparkles} from 'lucide-react'
import {useStore} from '@/store'
import {useLook} from '@/lib/refined'
import {compose} from './Reading'
export function PromptExtras({input}:{input:React.RefObject<HTMLTextAreaElement|null>}){
 const chat=useStore(s=>s.chats.find(c=>c.id===s.activeId))
 const recent=useLook(s=>s.recent)
 const el=useRef<HTMLDivElement>(null)
 const [open,show]=useState(false)
 const list=Array.from(new Set(chat?.messages.slice(-60).filter(m=>m.role==='user').map(m=>m.content).reverse())).slice(0,12)
 function close(){show(false)}
 return <div className="ref-history" ref={el} onKeyDown={e=>{if(e.key==='Escape')close()}} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node))close()}}>
 <button type="button" aria-expanded={open} className="ref-wand" onClick={()=>show(!open)} title="Prompt tools" aria-label="Prompt tools"><WandSparkles size={16}/></button>
 {open&&<div>
 <button onClick={()=>{
   const ta=input.current
   if(!ta)return
   close()
   const text=ta.value.trim()
   ta.value=(text?text+'\n\n':'')+'Ask for any missing context, then give a concise answer with an example and practical next steps.'
   ta.dispatchEvent(new Event('input',{bubbles:true}));ta.focus()
 }} type="button"><WandSparkles size={14}/>Add clarity instructions</button>
 {!chat?.id.startsWith('temp-')&&!!recent.length&&<><strong>Recent commands</strong>{recent.map(t=><button type="button" key={t} onClick={()=>{close();compose('/'+t+' ')}}>/{t}</button>)}</>}
 <strong><History size={13}/>This conversation</strong>
 {!list.length&&<span>No previous prompts</span>}{list.map(t=><button type="button" key={t} onClick={()=>{close();compose(t)}}>{t.slice(0,110)}</button>)}
 </div>}</div>
}
