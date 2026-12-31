'use client'
import {useEffect,useRef,useState} from 'react'
import {ArrowUp,ArrowDown,GripVertical,X,PanelRightOpen} from 'lucide-react'
import {downloadText} from '@/lib/utils'
import {useDesk,saveDesk} from '@/lib/workspace'
import {ExportOffice} from './Office'

export function reorder<T>(list:T[],from:number,to:number){
 if(from===to||from<0||from>=list.length||to<0||to>=list.length)return list
 const next=list.slice()
 next.splice(to,0,...next.splice(from,1))
 return next
}
export function SideDraft({chat}:{chat:string|null}){
 const [open,show]=useState(false)
 const [notice,info]=useState('')
 const [scratch,write]=useState<string[]>([])
 const drag=useRef(-1)
 const drafts=useDesk(d=>d.sideDrafts)
 const id=chat&&!chat.startsWith('temp-')?chat:''
 const blocks=id?drafts[id]||[]:scratch
 function update(next:string[]){
   if(next.length>20||next.join('').length>80000){info('Limit of 20 blocks or 80,000 characters. Export or remove a block first.');return}
   if(id){
     const all={...useDesk.getState().sideDrafts}
     if(next.length)all[id]=next
     else delete all[id]
     if(JSON.stringify(all).length>400000){info('Draft storage is full. Export and remove old drafts first.');return}
     saveDesk({sideDrafts:all},150)
   }else write(next)
   info('')
 }
 useEffect(()=>{
   const add=(e:Event)=>{
     const value=(e as CustomEvent).detail
     if(typeof value!=='string'||!value)return
     update([...blocks,value]);show(true)
   }
   window.addEventListener('x1-side',add)
   return ()=>window.removeEventListener('x1-side',add)
 })
 const text=blocks.join('\n\n')
 if(!open)return blocks.length?<button aria-label="Show side draft" title="Show side draft" className="fixed right-3 top-24 z-20 rounded-xl border bg-background p-2 shadow print:hidden" onClick={()=>show(true)}><PanelRightOpen size={17}/></button>:null
 return <aside aria-label="Side draft" className="fixed inset-y-0 right-0 z-30 flex w-[min(420px,100vw)] flex-col gap-3 border-l bg-background p-4 shadow-xl xl:static xl:w-[33%] xl:shadow-none print:hidden">
   <div className="flex items-center justify-between"><strong>Side draft</strong><button aria-label="Hide draft" onClick={()=>show(false)}><X size={18}/></button></div>
   <p className="text-xs text-muted-foreground">{id?'Saved on this device with this chat.':'Temporary · cleared when you switch chats.'} Add replies and arrange copies here. Original messages stay intact.</p>
   <div className="min-h-0 flex-1 space-y-3 overflow-y-auto">
    {blocks.map((v,i)=><section key={i} className="rounded-xl border p-3" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();update(reorder(blocks,drag.current,i));drag.current=-1}}>
      <div className="mb-2 flex items-center gap-3 text-xs text-muted-foreground">
       <span draggable onDragStart={e=>{drag.current=i;e.dataTransfer.setData('text/plain',String(i+1))}} onDragEnd={()=>drag.current=-1} className="mr-auto flex cursor-grab gap-1"><GripVertical size={14}/>Block {i+1}</span>
       <button disabled={!i} aria-label="Move up" onClick={()=>update(reorder(blocks,i,i-1))}><ArrowUp size={15}/></button>
       <button disabled={i===blocks.length-1} aria-label="Move down" onClick={()=>update(reorder(blocks,i,i+1))}><ArrowDown size={15}/></button>
       <button onClick={()=>update(blocks.filter((_,n)=>n!==i))}>Remove</button>
      </div>
      <textarea className="w-full resize-y rounded bg-transparent text-sm leading-relaxed" aria-label={'Draft block '+(i+1)} rows={8} value={v} onChange={e=>update(blocks.map((s,n)=>i===n?e.target.value:s))}/>
    </section>)}
    <button className="text-sm text-primary" onClick={()=>update([...blocks,''])}>+ Add block</button>
   </div>
   {notice&&<p role="alert" className="text-sm">{notice}</p>}
   <div className="flex flex-wrap items-center gap-2"><button className="text-sm" disabled={!text.trim()} onClick={()=>downloadText(text,'X1-draft.md','text/markdown')}>Markdown</button><ExportOffice text={text}/></div>
 </aside>
}
