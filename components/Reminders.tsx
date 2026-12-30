'use client'
import {useState,useEffect} from 'react'
import {saveDesk,useDesk} from '@/lib/workspace'
import {downloadText} from '@/lib/utils'
import {calendarEntry} from '@/lib/calendar'
import {notify} from '@/lib/dialogs'
import {Button} from './ui/button'

export function useReminders(){
 useEffect(()=>{
  function check(){
   const rows=useDesk.getState().reminders
   const due=rows.filter(item=>item.at<=Date.now()&&!item.shown)
   if(!due.length)return
   saveDesk({reminders:rows.map(r=>due.includes(r)?{...r,shown:true}:r)})
   void notify('Scheduled reminders',due.map(r=>r.title).join('\n'))
  }
  const timer=setInterval(check,10000)
  return ()=>clearInterval(timer)
 },[])
}
export function Reminders(){
 const rows=useDesk(s=>s.reminders)
 const [title,name]=useState(''),[time,schedule]=useState('')
 const at=new Date(time).getTime()
 return <div className="space-y-3 text-sm">
  <label className="grid gap-1">Reminder<input className="rounded-lg border bg-background p-2" maxLength={160} value={title} placeholder="Review the project draft" onChange={e=>name(e.target.value)}/></label>
  <label className="grid gap-1">Local date and time<input className="rounded-lg border bg-background p-2" type="datetime-local" value={time} onChange={e=>schedule(e.target.value)}/></label>
  <Button disabled={!title.trim()||!(at>Date.now())||rows.length>=50} onClick={()=>{
    if(at<=Date.now())return
    saveDesk({reminders:[...rows,{id:crypto.randomUUID(),at,title:title.trim(),shown:false}].sort((a,b)=>a.at-b.at)})
    name('');schedule('')
  }}>Schedule reminder</Button>
  {rows.length>=50&&<p>Remove an old reminder to add another.</p>}
  {rows.map(item=><div key={item.id} className="space-y-1 border-t pt-3">
    <strong className="block break-words">{item.title}</strong>
    <div className="text-xs text-muted-foreground">{new Date(item.at).toLocaleString()} {item.shown?' · Delivered':''}</div>
    <button className="mr-4 text-primary" onClick={()=>downloadText(calendarEntry(item.title,item.at,item.id),'reminder.ics','text/calendar')}>Export to calendar</button>
    <button onClick={()=>saveDesk({reminders:rows.filter(r=>r.id!==item.id)})}>Remove</button>
  </div>)}
 </div>
}
