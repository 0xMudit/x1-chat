import {validSkill,type Skill} from './skills'
import { HISTORY_LIMIT, learnPrompt, validExample, type PromptExample } from './prompt-history'
import type { Memory } from './memory'
import {create} from 'zustand'
export const defaults={
 sideDrafts:{} as Record<string,string[]>, projectMemory:false, recallPrompts:false, compressHistory:true, shelves:{} as Record<string,'archive'|'bin'>,
 studioJobs:[] as import('./studio').Job[], adaptiveProfile:false, followSeconds:9, reviewMemory:false, autoLocal:false, tabs:[] as string[],
 reminders:[] as {id:string;at:number;title:string;shown:boolean;task?:string}[],
 meter:undefined as import('./usage').Meter|undefined,
 parents:{} as Record<string,string>,
 snippets:[] as string[],accent:'sunrise',compact:false,
 skills:[] as Skill[], suggestions:true, learnSuggestions:true, promptHistory:[] as PromptExample[], memoryOn:true, memories:[] as Memory[], autoWeather:false,
 categories:[] as string[], collapsedGroups:[] as string[],
 drafts:{} as Record<string,string>,folders:{} as Record<string,string>,pins:{} as Record<string,boolean>,notes:{} as Record<string,string>,
 followWake:false,wakePhrase:'Hey Yuri',voice:'Yuri',speed:1,device:'',chime:true,barge:false, font:16, calm:false, contrast:false, flows:{} as Record<string,string>, templates:[] as string[],prompts:{} as Record<string,string>,mode:'Balanced',idle:0
}
export type Desk=typeof defaults
export const useDesk=create<Desk>(()=>({...defaults}))
let queued=Promise.resolve(),ready=false,timer:ReturnType<typeof setTimeout>
let opening: Promise<void> | undefined
export function fetchDesk(){
 return opening ??= loadDesk().catch(e=>{opening=undefined;throw e})
}
async function loadDesk(){
 const r=await fetch('/api/workspace')
 if(!r.ok)throw Error('Settings unavailable')
 const v=await r.json()
 const init={...defaults}
 for(const k of Object.keys(defaults) as (keyof Desk)[]){
   if(v[k]!=null&&typeof v[k]===typeof defaults[k]&&Array.isArray(v[k])===Array.isArray(defaults[k]))Object.assign(init,{[k]:v[k]})
 }
 if(typeof window!=='undefined' && window.yuri?.engineIdle){
   const idle=await window.yuri.engineIdle().catch(()=>undefined)
   if(typeof idle==='number' && [0,1,5,15,30].includes(idle))init.idle=idle
 }
 if(v.meter && typeof v.meter==='object')init.meter=v.meter
 init.sideDrafts=Object.fromEntries(Object.entries(init.sideDrafts).filter(([id,items])=>
   !id.startsWith('temp-')&&Array.isArray(items)&&items.length<=20&&items.every(v=>typeof v==='string')&&items.join('').length<=80000))
 init.shelves=Object.fromEntries(Object.entries(init.shelves).filter(([id,s])=>!id.startsWith('temp-')&&(s==='archive'||s==='bin')))
 init.templates=init.templates.filter(s=>typeof s==='string'&&s.trim()&&s.length<=500).slice(-20)
 init.reminders=init.reminders.filter(r=>r&&typeof r.id==='string'&&/^[a-f0-9-]{36}$/.test(r.id)&&typeof r.title==='string'&&r.title.length<=160&&Number.isFinite(r.at)&&r.at>0&&r.at<8640000000000000).slice(0,50)
 init.tabs=Array.from(new Set(init.tabs.filter(id=>typeof id==='string' && id.length<=100 && !id.startsWith('temp-')))).slice(-8)
 init.reminders=init.reminders.map(r=>({...r,task:typeof r.task==='string'&&r.task.length<=500?r.task:undefined}))
 init.snippets=init.snippets.filter(s=>typeof s==='string'&&s.length<=12000).slice(0,50)
 init.skills=init.skills.filter(validSkill)
 init.categories=categoryNames(init)
 init.collapsedGroups=init.collapsedGroups.filter(key=>typeof key==='string')
 init.memories=init.memories.filter(m=>m && typeof m.text==='string' && m.text.length<=240 &&
   typeof m.key==='string' && typeof m.chat==='string' && !m.chat.startsWith('temp-')).slice(0,24)
 // On upgrade keep only the questions already eligible for autocomplete.
 const previous=init.suggestions && init.memoryOn && init.learnSuggestions
   ? init.memories.filter(m=>m.key==='Question').map(({chat,text})=>({chat,text,uses:1})) : []
 init.promptHistory=(v.promptHistory===undefined?previous:init.promptHistory).filter(validExample).slice(0,HISTORY_LIMIT)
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
export function recordPrompt(chat:string,text:string){
 const d=useDesk.getState()
 if(!d.suggestions || !d.memoryOn || !d.learnSuggestions)return
 const promptHistory=learnPrompt(d.promptHistory,chat,text)
 if(promptHistory!==d.promptHistory)saveDesk({promptHistory},150)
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
 const sideDrafts={...d.sideDrafts};delete sideDrafts[id]
 const shelves={...d.shelves};delete shelves[id]
 delete folders[id];delete drafts[id]
 for(const k in pins)if(k.startsWith(id+'/'))delete pins[k]
 saveDesk({shelves,sideDrafts,tabs:d.tabs.filter(t=>t!==id),folders,pins,drafts,promptHistory:d.promptHistory.filter(p=>p.chat!==id),memories:d.memories.filter(m=>m.chat!==id)})
}

// Existing Workspace labels and new empty categories share one name list.
export function categoryNames(d: Pick<Desk,'categories'|'folders'>) {
 return Array.from(new Set([...d.categories,...Object.values(d.folders)]
   .filter(name=>typeof name==='string' && name.trim().length>0)))
}

export function toggleGroup(key:string, open?:boolean) {
 const {collapsedGroups}=useDesk.getState()
 const show=open ?? collapsedGroups.includes(key)
 if(show!==collapsedGroups.includes(key))return
 saveDesk({collapsedGroups:show ? collapsedGroups.filter(k=>k!==key) : [...collapsedGroups,key]})
}

export function assignCategory(id:string, name:string) {
 if(id.startsWith('temp-'))return
 const d=useDesk.getState()
 const categories=categoryNames(d), folders={...d.folders}
 const label=name.trim().slice(0,50)
 const value=categories.find(n=>n.toLowerCase()===label.toLowerCase()) ?? label
 if(value){
   folders[id]=value
   if(!categories.includes(value))categories.push(value)
 }else delete folders[id]
 saveDesk({folders,categories,collapsedGroups:d.collapsedGroups.filter(k=>value
   ? k!=='categories' && k!=='folder:'+value : k!=='recent' && k!=='pinned')})
}

export function editCategory(previous:string, next:string) {
 const d=useDesk.getState(), names=categoryNames(d)
 const name=next.trim().slice(0,50)
 if(!previous && !name || previous && !names.includes(previous))return false
 if(name && names.some(n=>n!==previous && n.toLowerCase()===name.toLowerCase()))return false
 const categories=previous ? names.map(n=>n===previous ? name : n).filter(Boolean) : [...names,name]
 const folders={...d.folders},notes={...d.notes},drafts={...d.drafts}
 if(previous){
   for(const [id,folder] of Object.entries(folders))if(folder===previous){
     if(name)folders[id]=name
     else delete folders[id]
   }
   for(const [record,prefix] of [[notes,'p:'],[drafts,'folder:']] as const){
     const old=record[prefix+previous]
     delete record[prefix+previous]
     if(name && old)record[prefix+name]=old
   }
 }
 saveDesk({categories,folders,notes,drafts,collapsedGroups:d.collapsedGroups.filter(k=>
   k!=='categories' && k!=='folder:'+previous && k!=='folder:'+name)})
 return true
}
