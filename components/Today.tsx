'use client'
import {useState} from 'react'
import {useDesk,saveDesk} from '@/lib/workspace'
import {useStore} from '@/store'
import {useApi} from '@/lib/api-models'
import {Button} from './ui/button'
import {googleDraft} from '@/lib/calendar'
import {confirmAction} from '@/lib/dialogs'

const field='rounded-xl border bg-background p-2.5 text-sm'
export function GoogleDraft(){
 const [subject,change]=useState(''),[to,address]=useState(''),[body,edit]=useState(''),[time,set]=useState('')
 const [event,mode]=useState(false)
 const start=new Date(time).getTime()
 const link=googleDraft(subject,body,to,event?start:undefined)
 return <div className="grid gap-3">
  <div className="flex gap-2">{['Gmail','Google Calendar'].map((name,i)=><Button key={name} size="sm" variant={event===!!i?'default':'outline'} onClick={()=>mode(!!i)}>{name}</Button>)}</div>
  {event?<input aria-label="Start time" className={field} type="datetime-local" value={time} onChange={e=>set(e.target.value)}/>:<input className={field} placeholder="Recipient" aria-label="Recipient" type="email" value={to} onChange={e=>address(e.target.value)}/>}
  <input className={field} placeholder={event?'Event name':'Subject'} aria-label="Title" value={subject} maxLength={120} onChange={e=>change(e.target.value)}/>
  <textarea className={field} rows={6} placeholder="Draft something…" value={body} maxLength={1500} onChange={e=>edit(e.target.value)}/>
  <p className="text-xs text-muted-foreground">{event?'30 minutes · Start in local time. ':''}Opening a draft shares these fields with Google in a browser URL that can appear in history. Review the account and details there before sending or saving.</p>
  <Button disabled={!link} onClick={()=>{if(link)window.open(link,'_blank','noopener,noreferrer')}}>Review in {event?'Google Calendar':'Gmail'}</Button>
 </div>
}

export function Today({close}:{close:()=>void}){
 const {chats,setActiveId,replies}=useStore()
 const {reminders,drafts,shelves}=useDesk()
 const now=new Date()
 const items=reminders.filter(r=>!r.shown||new Date(r.at).toDateString()===now.toDateString()).slice(0,8)
 const recent=chats.filter(c=>!shelves[c.id]&&!c.id.startsWith('temp-')).slice(0,5)
 return <div className="space-y-4 text-sm">
   <div className="rounded-2xl bg-gradient-to-br from-orange-400/20 to-primary/5 p-4">
     <div className="mb-1 text-xs font-medium text-primary">{now.toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})}</div>
     <h3 className="text-xl font-semibold">{now.getHours()<12?'Good morning':now.getHours()<18?'Good afternoon':'Good evening'}</h3>
     <p className="mt-1 text-muted-foreground">{reminders.filter(r=>!r.shown&&new Date(r.at).toDateString()===now.toDateString()).length} reminders today · {chats.filter(c=>!shelves[c.id]&&!c.id.startsWith('temp-')&&drafts[c.id]).length} chat drafts</p>
   </div>
   <h3 className="font-semibold">Today and upcoming</h3>
   {!items.length&&<p className="text-muted-foreground">Nothing scheduled. Open Reminders with Ctrl+K.</p>}
   {items.map(r=><div className="break-words" key={r.id}>{r.title}<small className="block text-muted-foreground">{new Date(r.at).toLocaleString()}{r.shown?' · Delivered':''}</small></div>)}
   <h3 className="font-semibold">Resume a conversation</h3>
   {recent.map(c=><button key={c.id} className="block w-full truncate rounded-lg border px-3 py-2 text-left hover:bg-secondary" onClick={()=>{close();setActiveId(c.id)}}>{replies[c.id]?'● ':drafts[c.id]?'Draft · ':''}{c.title}</button>)}
   <p className="text-xs text-muted-foreground">Quick question from another Windows app? Press Ctrl+Shift+Space while X1 is running. If already assigned, Windows may keep the existing shortcut.</p>
 </div>
}

export function Privacy({close}:{close:()=>void}){
 const {memories,promptHistory,memoryOn,reviewMemory,learnSuggestions}=useDesk()
 const {chats,setActiveId}=useStore()
 const api=useApi(s=>s.selected)
 return <div className="space-y-4 text-sm">
  <p className="rounded-xl border p-3">{api?'Selected provider · '+api.host+' · Receives API chat text. Temporary chat stays local.':'Local inference · Online searches and connected tools can still share requests.'}</p>
  <div className="grid gap-3">
   <label><input type="checkbox" checked={memoryOn} onChange={e=>saveDesk({memoryOn:e.target.checked})}/> Local memory · {memories.length} items</label>
   <label><input type="checkbox" checked={reviewMemory} onChange={e=>saveDesk({reviewMemory:e.target.checked})}/> Ask before remembering preferences</label>
   <label><input type="checkbox" checked={learnSuggestions} onChange={e=>saveDesk({learnSuggestions:e.target.checked})}/> Learn suggestions · {promptHistory.length} saved</label>
  </div>
  <div className="max-h-48 space-y-3 overflow-auto">{memories.map((m,i)=>{
   const origin=chats.find(c=>c.id===m.chat&&!useDesk.getState().shelves[c.id])
   return <div key={i} className="border-t pt-2"><strong className="text-xs text-primary">{m.key}</strong><p className="break-words">{m.text}</p>
    {origin&&<button className="max-w-full truncate text-xs underline" onClick={()=>{close();setActiveId(origin.id)}}>Source · {origin.title}</button>}
   </div>
  })}</div>
  <p className="text-xs text-muted-foreground">Edit individual entries in Settings → Chat. Manage encrypted indexes via Code → Forget folder. Ctrl+Alt+Y stops Yuri and window sharing.</p>
  <div className="flex flex-wrap gap-2">
   {['Yuri','Plugins','API'].map(name=><Button size="sm" key={name} variant="outline" onClick={()=>{close();window.dispatchEvent(new Event('x1-'+name.toLowerCase()))}}>{name} settings</Button>)}
   <Button size="sm" variant="outline" onClick={async()=>{
    if(await confirmAction('Remove memory and learned suggestions?', 'Clear both',{kind:'danger',note:'Your original chats stay on this PC.'}))saveDesk({memories:[],promptHistory:[]})
   }}>Clear personal memory</Button>
  </div>
 </div>
}
