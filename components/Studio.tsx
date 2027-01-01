'use client'
import {useEffect,useState} from 'react'
import {X,Layers3} from 'lucide-react'
import {useStore} from '@/store'
import {saveDesk,useDesk} from '@/lib/workspace'
import {personalStyle} from '@/lib/memory'
import {pickLocal} from '@/lib/session'
import type {Library} from './ModelPicker'
import {unseal,exportFile,type Transfer} from '@/lib/transfer'
import {Research,Knowledge,Schedule,Clock} from './StudioTools'
import {Artifact} from './Artifact'
import type {Chat} from '@/types'
import './studio.css'

function Sync(){
 const {activeId,chats,replies}=useStore()
 const desk=useDesk()
 const [password,key]=useState(''),[memory,include]=useState(false),[prefs,options]=useState(false)
 const [data,stage]=useState<Transfer>(),[notice,info]=useState(''),[busy,wait]=useState(false)
 const chat=chats.find(c=>c.id===activeId&&!c.id.startsWith('temp-')&&!desk.shelves[c.id]&&!replies[c.id])
 async function run(fn:()=>Promise<void>){
   wait(true);info('')
   try{await fn()}catch{info('Could not transfer. Check your password, file and size limits.')}finally{wait(false)}
 }
 async function send(){
  if(!chat)return
  const messages=chat.messages.flatMap(m=>m.role==='system'?[]:[{role:m.role,content:m.content}])
  const notes=memory&&desk.memoryOn?desk.memories.filter(m=>m.chat===chat.id&&m.key!=='Question').map(m=>m.text):[]
  await exportFile({title:chat.title,messages,notes,prefs:prefs?{font:desk.font,compact:desk.compact}:undefined},password)
  key('');info('Encrypted file ready. Transfer it to your phone and open it in the companion page.')
 }
 async function accept(){
  if(!data)return
  const same=chats.find(c=>!c.id.startsWith('temp-')&&!desk.shelves[c.id]&&c.title===data.title&&c.messages.length===data.messages.length&&c.messages.every((m,i)=>m.role===data.messages[i].role&&m.content===data.messages[i].content))
  let saved=same
  if(!saved){
   const r=await fetch('/api/workspace',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify([{title:data.title,pinned:false,messages:data.messages}])})
   if(!r.ok)throw Error()
   const [row]:Chat[]=await r.json()
   saved=row
   useStore.setState(s=>({chats:[row,...s.chats]}))
  }
  const id=saved.id
  if(memory&&desk.memoryOn){
   const notes=data.notes.filter(t=>!desk.memories.some(m=>m.chat===id&&m.text===t)).slice(0,24-desk.memories.length)
   saveDesk({memories:[...desk.memories,...notes.map(text=>({text,key:'Preference',chat:id}))]})
  }
  if(prefs&&data.prefs)saveDesk({font:data.prefs.font,compact:data.prefs.compact})
  useStore.getState().setActiveId(id);stage(undefined);key('');info(same?'Opened the matching chat.':'Imported as a separate chat. Existing messages are unchanged.')
 }
 return <><h3>Encrypted transfer</h3><p>Manual sync with the Android browser companion at <strong>x1-chat-0x-mudit.vercel.app/sync</strong>. Move the encrypted file yourself. The native APK does not sync automatically.</p>
 <p>Only the open saved conversation’s text is exported. Check messages for sensitive content. No attachments, account tokens or temporary chats. Up to 500 messages and 4 MB.</p>
 <input type="password" autoComplete="off" maxLength={256} aria-label="Transfer passphrase" placeholder="Passphrase · 12 or more characters" disabled={busy} value={password} onChange={e=>key(e.target.value)}/>
 {data&&<article><b>{data.title}</b><p>{data.messages.length} messages · {data.notes.length} memory notes</p>
 {data.notes.map((m,i)=><p key={i}>{m}</p>)}
 {data.prefs&&<p>{data.prefs.font}px · {data.prefs.compact?'Compact':'Comfortable'}</p>}</article>}
 <label><input type="checkbox" checked={memory} disabled={!desk.memoryOn} onChange={e=>include(e.target.checked)}/> Include memory notes {data?'(up to '+(24-desk.memories.length)+' free slots)':'from this chat'}</label>
 <label><input type="checkbox" checked={prefs} onChange={e=>options(e.target.checked)}/> Include font size and spacing</label>
 <div className="st-actions">
 {data?<><button disabled={busy} onClick={()=>void run(accept)}>Import reviewed copy</button><button disabled={busy} onClick={()=>stage(undefined)}>Discard</button></>:<>
 <button disabled={busy||!chat?.messages.length||password.trim().length<12} onClick={()=>void run(send)}>Export open chat</button>
 <label>Open file<input type="file" className="sr-only" disabled={busy||password.trim().length<12} onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void run(async()=>{const box=await unseal(file,password);include(false);options(false);stage(box);key('')})}}/></label></>}
 </div><p role="status">{busy?'Working locally…':notice}</p></>
}

function Personal(){
 const desk=useDesk(),chat=useStore(s=>s.activeId)
 const [library,load]=useState<Library>(),[query,edit]=useState('Compare two algorithms')
 useEffect(()=>{void window.yuri?.modelLibrary?.().then(load).catch(()=>{})},[])
 const target=library&&pickLocal(library,query,false)
 return <><h3>Personal memory</h3>
 <p>Adapt to recurring topics and writing preferences after three matching uses. Uses local suggestion history within your memory scope. Temporary chats stay separate.</p>
 <label><input type="checkbox" checked={desk.adaptiveProfile} disabled={!desk.memoryOn||!desk.suggestions||!desk.learnSuggestions} onChange={e=>saveDesk({adaptiveProfile:e.target.checked})}/> Adapt to my prompts</label>
 <p>{(!desk.memoryOn||!desk.suggestions||!desk.learnSuggestions)?'Enable memory and learning in chat settings first.':personalStyle(chat||'').join(' · ')||'No learned patterns active.'}</p>
 <h3>Smart model router</h3><label><input type="checkbox" checked={desk.autoLocal} onChange={e=>saveDesk({autoLocal:e.target.checked})}/> Route local prompts automatically</label>
 <p>Short questions favor a small model. Complex tasks consider free RAM, GPU memory and compatible installed models. Images require vision. API chats stay on your chosen provider.</p>
 <input aria-label="Test model routing" value={query} onChange={e=>edit(e.target.value)}/>
 <p>{target?'Suggested model · '+target.id:'No compatible model found.'}</p>
 <h3>Quick controls</h3><p>Ctrl+Shift+Space opens X1 Quick. Select text in a supported Windows app and press Ctrl+Shift+J to bring it into Quick. Review before asking locally. Esc closes the panel.</p>
 <p>In Settings → Yuri, set a wake phrase and enable Yuri Live for follow-ups and voice interruptions. For PC tasks, try /napolean Open Notepad then type Meeting notes.</p></>
}
const tabs=['Artifacts','Knowledge','Research','Schedule','Personal','Sync']
export default function Studio(){
 const [open,show]=useState(false),[tab,pick]=useState(tabs[0])
 const id=useStore(s=>s.activeId)
 const reply=useStore(s=>s.chats.find(c=>c.id===id)?.messages.filter(m=>m.role==='assistant').at(-1)?.content||'')
 useEffect(()=>{
  function start(e:Event){const t=(e as CustomEvent).detail;if(tabs.includes(t))pick(t);show(true)}
  window.addEventListener('x1-studio',start)
  return()=>window.removeEventListener('x1-studio',start)
 },[])
 return <><Clock/>{open&&<aside className="xstudio" aria-label="X1 Studio">
  <header><Layers3 size={20}/> Studio <button aria-label="Close Studio" onClick={()=>show(false)}><X size={16}/></button></header>
  <nav>{tabs.map(t=><button key={t} aria-pressed={t===tab} onClick={()=>pick(t)}>{t}</button>)}</nav>
  <section>{tab==='Artifacts'?<Artifact key={id} reply={reply}/>:tab==='Knowledge'?<Knowledge/>:tab==='Research'?<Research reply={reply}/>:tab==='Schedule'?<Schedule/>:tab==='Personal'?<Personal/>:<Sync/>}</section>
 </aside>}</>
}
