import {archive,restoredMetadata} from '@/lib/backup'
import { confirmAction } from '@/lib/dialogs'
import {Workflows} from './Workflows'
import {ProjectEditor} from './ProjectEditor'
import {useDesk,saveDesk,fetchDesk,categoryNames,assignCategory} from '@/lib/workspace'
import {useStore} from '@/store'
import type {Chat} from '@/types'
import {useState,useEffect,useRef} from 'react'
import {createPortal} from 'react-dom'
import {Button} from './ui/button'
import {Dialog,DialogContent,DialogTitle,DialogDescription} from './ui/dialog'
import {downloadText} from '@/lib/utils'
import {Search,Folder,GitBranch,Bookmark,BookmarkCheck,Columns2,Printer,Archive} from 'lucide-react'
export function branchRows(items:Chat[],parents:Record<string,string>){
 const known=new Set(items.map(c=>c.id)),children=new Map<string,Chat[]>()
 for(const c of items){
  const key=known.has(parents[c.id])?parents[c.id]:''
  if(!children.has(key))children.set(key,[])
  children.get(key)!.push(c)
 }
 const seen=new Set<string>(),rows:{item:Chat;depth:number}[]=[]
 // Include orphaned or cyclic branches once, even after history is removed.
 const stack=[...(children.get('')||[]),...items].reverse().map(item=>({item,depth:0}))
 while(stack.length){
  const row=stack.pop()!
  if(seen.has(row.item.id))continue
  seen.add(row.item.id);rows.push(row)
  for(const item of [...(children.get(row.item.id)||[])].reverse())stack.push({item,depth:row.depth+1})
 }
 return rows
}
export function DeskInit(){
 const {font,calm,contrast}=useDesk()
 const [err,setErr]=useState(false)
 useEffect(()=>{
  const fail=()=>setErr(true)
  void fetchDesk().catch(fail)
  const flush=()=>saveDesk({})
  window.addEventListener('pagehide',flush)
  window.addEventListener('x1-save-error',fail)
  return ()=>{window.removeEventListener('pagehide',flush);window.removeEventListener('x1-save-error',fail)}
 },[])
 useEffect(()=>{
  const root=document.documentElement
  root.style.fontSize=Math.max(13,Math.min(22,font))+'px'
  root.classList.toggle('x1-still',calm)
  root.classList.toggle('x1-contrast',contrast)
 },[font,calm,contrast])
 return err?<button role="alert" className="fixed bottom-3 right-3 z-50 rounded-xl bg-card p-3" onClick={()=>setErr(false)}>Couldn’t save your local workspace. Check disk space.</button>:null
}
export function Projects({onNavigate}:{onNavigate:()=>void}){
 const {chats,activeId,generating,setActiveId}=useStore()
 const d=useDesk()
 const chat=chats.find(c=>c.id===activeId)
 const isTemp=!!activeId?.startsWith('temp-')
 const [open,setOpen]=useState(false),[folder,setFolder]=useState(''),[notice,setNotice]=useState('')
 const [q,search]=useState(''),[at,jump]=useState(0),[find,setFind]=useState(false)
 const [marks,setMarks]=useState(false)
 const [compare,setCompare]=useState<string[]>([])
 const file=useRef<HTMLInputElement>(null)
 const matches=!find || !q ? [] : chat?.messages.map((m,i)=>m.content.toLowerCase().includes(q.toLowerCase())?i:-1).filter(i=>i>=0)||[]
 const project=chat&&d.folders[chat.id]||''
 useEffect(()=>{setFind(false);search('');jump(0);setCompare([])},[activeId])
 useEffect(()=>{
  const hot=(e:KeyboardEvent)=>{if(location.hash!=='#settings'&&e.ctrlKey&&e.shiftKey&&e.key.toLowerCase()==='f'){e.preventDefault();setFind(true)}}
  window.addEventListener('keydown',hot)
  return ()=>window.removeEventListener('keydown',hot)
 },[])
 function go(i:number){
   window.dispatchEvent(new CustomEvent('x1-reveal-message',{detail:i}))
 }
 useEffect(()=>{if(q&&matches.length)go(matches[at%matches.length])},[q,at]) // eslint-disable-line react-hooks/exhaustive-deps
 const [includeNotes,setIncludeNotes]=useState(false)
 async function restore(items:Chat[],names?:string[],stars?:number[][],parent?:string,branches?:unknown,instructions?:unknown){
  const res=await fetch('/api/workspace',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(items)})
  if(!res.ok)throw Error('Unsupported chat data. No changes made.')
  const saved:Chat[]=await res.json()
  const folders={...d.folders},pins={...d.pins}
  saved.forEach((c,i)=>{
   if(typeof names?.[i]==='string')folders[c.id]=names[i].slice(0,50)
   if(Array.isArray(stars?.[i]))for(const n of stars[i])if(c.messages[n])pins[c.id+'/'+n]=true
  })
  const extra=restoredMetadata(saved.map(c=>c.id),d,branches,instructions)
  saveDesk({folders,pins,...extra,...(parent?{parents:{...d.parents,[saved[0].id]:parent}}:{})})
  useStore.setState(s=>({chats:[...saved,...s.chats],activeId:saved[0].id}))
  setOpen(false)
 }
 const saved=chats.filter(c=>!c.id.startsWith('temp-')&&d.shelves[c.id]!=='bin')
 return <>
 <div className="project-nav print:hidden">
  <button onClick={()=>{setFolder(project);setOpen(true);setNotice('')}} className="inline-flex items-center gap-2 rounded-full border px-3 py-1.5 hover:bg-accent"><Folder size={14}/>Workspace</button>
  <ProjectEditor/><Workflows apply={text=>{onNavigate();window.dispatchEvent(new CustomEvent('x1-compose',{detail:text}))}}/>
  {!!chat?.messages.length&&<button className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 hover:bg-accent" onClick={()=>{onNavigate();setFind(!find)}}><Search size={13}/>Find in this chat</button>}
 </div>
 {find&&chat&&createPortal(<div className="mx-auto flex max-w-md items-center gap-2 p-2 text-xs">
  <input autoFocus placeholder="Find in this chat" className="min-w-0 flex-1 rounded-lg bg-secondary p-2" value={q}
    onChange={e=>{search(e.target.value);jump(0)}} onKeyDown={e=>{if(e.key==='Enter')jump(at+1);if(e.key==='Escape')setFind(false)}}/>
  {q?matches.length:0} matches<button onClick={()=>jump(at+1)}>Next</button><button onClick={()=>setFind(false)}>Close</button>
 </div>,document.getElementById('chat-search-slot')!)}
 <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[640px]">
 <DialogTitle>Workspace</DialogTitle><DialogDescription>Organize saved conversations and control what the local model can use.</DialogDescription>
 {saved.some(c=>d.parents[c.id])&&<details className="rounded-xl border p-3 text-sm"><summary className="cursor-pointer">Conversation tree</summary>
 <div className="mt-2 max-h-56 overflow-auto">{branchRows(saved,d.parents).map(({item,depth})=><button key={item.id} className="block w-full truncate rounded-lg py-1.5 text-left hover:bg-accent aria-current:text-primary" style={{paddingLeft:Math.min(depth,12)*16+4}} aria-current={item.id===activeId?'page':undefined} onClick={()=>{setActiveId(item.id);setOpen(false);onNavigate()}}>{depth?'↳ ':''}{item.title}</button>)}</div></details>}
 {chat&&!isTemp&&<div className="space-y-2">
 <div className="flex gap-2"><input className="flex-1 rounded-lg border bg-background p-2 text-sm" value={folder} onChange={e=>setFolder(e.target.value)} list="folders" maxLength={50} placeholder="New or existing project"/>
 <datalist id="folders">{categoryNames(d).map(f=><option key={f} value={f}/>)}</datalist>
 <Button size="sm" onClick={()=>assignCategory(chat.id,folder)}>Assign</Button></div>
 {project&&<label className="block text-xs">Category instructions included with every prompt in {project}<textarea className="mt-1 w-full rounded-lg border bg-background p-2" maxLength={1800} value={d.notes['p:'+project]||''} onChange={e=>saveDesk({notes:{...d.notes,['p:'+project]:e.target.value}},150)}/></label>}
 </div>}
 <div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={()=>setMarks(!marks)}><Bookmark size={14}/>{marks?'All chats':'Bookmarks'}</Button>
 <Button size="sm" variant="outline" onClick={()=>{setOpen(false);setTimeout(()=>window.print(),280)}} disabled={!chat}><Printer size={14}/>Print</Button>
 <Button size="sm" variant="outline" disabled={generating||!saved.length} onClick={()=>{
  const json=JSON.stringify(archive(saved,d,includeNotes))
  if(saved.length>2000||new Blob([json]).size>256*1024*1024){setNotice('Backup exceeds the restore limit of 2,000 chats or 256 MiB. Export individual chats instead.');return}
  downloadText(json,'x1-backup.json','application/json')
 }}><Archive size={14}/>Back up</Button>
 <Button size="sm" variant="outline" disabled={generating} onClick={()=>file.current?.click()}>Restore</Button></div>
 <input ref={file} type="file" accept=".json" hidden onChange={async e=>{
 const f=e.target.files?.[0];e.target.value='';if(!f)return
 try{if(f.size>256*1024*1024){setNotice('Choose an archive up to 256 MiB.');return}
 const v=JSON.parse(await f.text());if(!['x1-archive-1','x1-archive-2'].includes(v.format)||!Array.isArray(v.chats))throw Error()
 const withNotes=includeNotes&&Array.isArray(v.instructions)&&v.instructions.length>0
 if(await confirmAction('Restore this backup?', 'Restore chats', {label:'Workspace',note:'Add '+v.chats.length+' conversations as new copies. Your existing chats will stay unchanged.'+(withNotes?' Only restore trusted files. New category instructions can influence future replies.':'')}))await restore(v.chats,v.projects,v.stars,undefined,v.branches,withNotes?v.instructions:undefined)}catch{setNotice('Could not restore this archive. Check its format.')}
 }}/>
 <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={includeNotes} onChange={e=>setIncludeNotes(e.target.checked)}/>Include category instructions on backup and restore</label>
 <p className="text-xs text-muted-foreground">Unencrypted backups include chats, images, branches, categories and bookmarks. Existing instructions stay unchanged. Drafts, credentials and temporary chats are excluded.</p>
 {notice&&<p role="status">{notice}</p>}
 <div className="max-h-48 overflow-y-auto text-sm">{open&&saved.slice().sort((a,b)=>(d.folders[a.id]||'').localeCompare(d.folders[b.id]||'')).map(c=>marks?c.messages.map((m,i)=>d.pins[c.id+'/'+i]&&<button key={c.id+i} className="block w-full truncate p-2 text-left hover:bg-accent" onClick={()=>{setActiveId(c.id);onNavigate();setOpen(false);setTimeout(()=>go(i),260)}}>★ {m.content}</button>):<button key={c.id} className="flex w-full gap-3 rounded-lg p-2 text-left hover:bg-accent" onClick={()=>{setActiveId(c.id);onNavigate();setOpen(false)}}><span className="w-24 shrink-0 truncate text-primary">{d.folders[c.id]||'General'}</span><span className="truncate">{c.title}</span></button>)}</div>
 {open&&chat&&!isTemp&&<details><summary className="cursor-pointer text-sm">Branch, bookmark or compare answers</summary>
 <div className="mt-3 max-h-56 space-y-3 overflow-y-auto">{chat.messages.map((m,i)=>m.role==='assistant'&&<div key={i} className="flex items-center gap-2 text-xs"><span className="flex-1 truncate">{m.content}</span>
 <button aria-label="Bookmark reply" onClick={()=>saveDesk({pins:{...d.pins,[chat.id+'/'+i]:!d.pins[chat.id+'/'+i]}})}>{d.pins[chat.id+'/'+i]?<BookmarkCheck size={18}/>:<Bookmark size={18}/>}</button>
 <button disabled={generating} title="Branch here" aria-label="Branch here" onClick={()=>void restore([{...chat,title:('Branch · '+chat.title).slice(0,190),messages:chat.messages.slice(0,i+1)}],[project],undefined,chat.id).catch(e=>setNotice(e.message))}><GitBranch size={18}/></button>
 <button aria-label="Compare reply" title="Compare reply" onClick={()=>setCompare([...compare.slice(-1),m.content])}><Columns2 size={18}/></button></div>)}</div>
 {!!compare.length&&<div className="mt-2 grid grid-cols-2 gap-3 text-xs">{compare.map((a,i)=><p key={i} className="whitespace-pre-wrap break-words rounded-lg bg-secondary p-2">{a}</p>)}</div>}
 </details>}
 </DialogContent></Dialog></>
}
