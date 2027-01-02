'use client'
import {useEffect,useState,useRef} from 'react'
import {Bookmark,ChevronsUpDown,Columns2,ListTree,X,Maximize2,Minimize2,ArrowUpRight} from 'lucide-react'
import {useStore} from '@/store'
import {saveDesk,useDesk} from '@/lib/workspace'
import {useLook} from '@/lib/refined'
import {toast,Resize} from './Refined'
import {MarkdownContent} from './MarkdownContent'
import {markup} from './Artifact'
import {downloadText} from '@/lib/utils'

export const compose=(detail:string)=>window.dispatchEvent(new CustomEvent('x1-compose',{detail}))
function split(detail: string){window.dispatchEvent(new CustomEvent('x1-split',{detail}))}
export function ReadingActions({text,fold,toggle}:{text:string;fold:boolean;toggle:()=>void}){
 const temporary=useStore(s=>s.activeId?.startsWith('temp-'))
 const saved=useDesk(s=>s.snippets.includes(text))
 function bookmark(){
  const {snippets}=useDesk.getState()
  if(!saved&&snippets.length>=50){toast('Library full. Remove a bookmark first.');return}
  saveDesk({snippets:saved?snippets.filter(t=>t!==text):[text,...snippets]})
  toast(saved?'Bookmark removed':'Saved to Library')
 }
 return <>
 {!temporary&&text.length<=12000&&<button aria-label="Bookmark reply" aria-pressed={saved} title="Bookmark reply" onClick={bookmark}><Bookmark size={15} fill={saved?'currentColor':'none'}/></button>}
 <button aria-label="Open beside chat" title="Open beside chat" onClick={()=>split(text)}><Columns2 size={15}/></button>
 {text.length>700&&<button title={fold?'Expand':'Collapse'} aria-expanded={!fold} onClick={toggle}><ChevronsUpDown size={15}/>{fold?'Expand':'Collapse'}</button>}
 </>
}
export function Outline(){
 const chat=useStore(s=>s.chats.find(c=>c.id===s.activeId))
 const [selection,pick]=useState('')
 const [visible,show]=useState(false),[limit,more]=useState(60)
 const details=useRef<HTMLDetailsElement>(null)
 useEffect(()=>{
   const change=()=>{
     const s=window.getSelection()
     pick(s&&!s.isCollapsed&&s.anchorNode?.parentElement?.closest('.ref-reading article')&&s.focusNode?.parentElement?.closest('.ref-reading article')?s.toString().trim().slice(0,3000):'')
   }
   const onClick=(e:Event)=>{if(details.current&&!details.current.contains(e.target as Node))details.current.open=false}
   document.addEventListener('selectionchange',change)
   document.addEventListener('pointerdown',onClick)
   return ()=>{document.removeEventListener('selectionchange',change);document.removeEventListener('pointerdown',onClick)}
 },[])
 return <>
 {selection&&<button className="ref-follow" onMouseDown={e=>e.preventDefault()} onClick={()=>{compose('Regarding this passage:\n> '+selection.replaceAll('\n','\n> ')+'\n\n');pick('');window.getSelection()?.removeAllRanges()}}>Ask about selection <ArrowUpRight size={14}/></button>}
 {!!chat&&chat.messages.length>2&&<details className="ref-outline" ref={details} onToggle={e=>show(e.currentTarget.open)} onKeyDown={e=>{if(e.key==='Escape')e.currentTarget.open=false}}>
 <summary title="Conversation outline" aria-label="Conversation outline"><ListTree size={18}/></summary>
 {visible&&<div>{chat.messages.length>limit&&<button onClick={()=>more(n=>n+60)}>Earlier messages</button>}{chat.messages.slice(-limit).map((m,n)=>{const i=Math.max(0,chat.messages.length-limit)+n;return m.role==='user'&&<button key={i} onClick={()=>{
 if(details.current)details.current.open=false
 window.dispatchEvent(new CustomEvent('x1-reveal-message',{detail:i}))
 }}>{m.content.slice(0,90)||'Attachment'}</button>})}</div>}</details>}
 </>
}

function Terminal(){
 const [command,type]=useState(''),[output,log]=useState('Choose a local folder to see available commands.'),[busy,lock]=useState(false)
 async function run(text:string){
  if(busy||!text.trim()||!window.yuri?.terminal)return
  lock(true)
  try{log(await window.yuri.terminal(text.trim()));type('')}
  catch{log('Command interrupted. Check the folder and try again.')}
  finally{lock(false)}
 }
 return <div className="ref-terminal">
 <button disabled={busy} onClick={()=>run('open')}>Choose folder</button>
 <button disabled={busy} onClick={()=>run('close')}>Disconnect</button>
 <pre role="status">{output}</pre>
 <form onSubmit={e=>{e.preventDefault();void run(command)}} className="flex gap-2">
 <input disabled={busy} className="min-w-0 flex-1 rounded-lg border bg-background p-2" aria-label="Local command" placeholder="help" value={command} onChange={e=>type(e.target.value)}/>
 <button disabled={busy||!command.trim()}>Run</button></form></div>
}

export function Split(){
 const id=useStore(s=>s.activeId)
 const chat=useStore(s=>s.chats.find(c=>c.id===id))
 const [open,show]=useState(false),[full,expand]=useState(false)
 const [mode,change]=useState('Document'),[text,write]=useState(''),[original,base]=useState('')
 const width=useLook(s=>s.panel)
 const [other,pick]=useState(-1)
 const [editing,edit]=useState(true)
 useEffect(()=>{
   const start=(e:Event)=>{
    const raw=String((e as CustomEvent).detail||'')
    const code=raw.match(/\x60{3}([\w-]*)\s*\n([\s\S]*?)\x60{3}/)
    const content=code?.[2]||raw
    write(content);base(content);pick(-1);edit(!raw)
    change(code?(/html|jsx|tsx/i.test(code[1])?'Markup':'Code'):'Document')
    show(true)
   }
   window.addEventListener('x1-split',start)
   return ()=>window.removeEventListener('x1-split',start)
 },[])
 useEffect(()=>{show(false);write('');base('');expand(false);pick(-1)},[id])
 if(!open)return null
 const version=mode==='Compare'?chat?.messages[other]?.content:undefined
 return <aside className={'ref-split'+(full?' ref-full':'')} style={{width}} aria-label="Split workspace">
 {!full&&<Resize panel/>}
 <header><strong>Workspace</strong>
 <button title={full?'Restore split':'Full screen'} aria-label={full?'Restore split':'Full screen'} onClick={()=>expand(!full)}>{full?<Minimize2 size={16}/>:<Maximize2 size={16}/>}</button>
 <button aria-label="Close workspace" onClick={()=>{show(false);expand(false)}}><X size={18}/></button></header>
 <div className="ref-split-menu"><select aria-label="Preview format" value={mode} onChange={e=>change(e.target.value)}>{['Document','Markup','Code','Compare','Changes',...(typeof window!=='undefined'&&window.yuri?.terminal?['Terminal']:[])].map(x=><option key={x}>{x}</option>)}</select>
 {mode==='Terminal'?null:mode==='Compare'?<select aria-label="Compare with" value={other} onChange={e=>pick(+e.target.value)}><option value={-1}>Pick another reply</option>{chat?.messages.map((m,i)=>m.role==='assistant'&&<option key={i} value={i}>{i+1} · {m.content.slice(0,35)}</option>)}</select>:<button aria-pressed={editing} onClick={()=>edit(!editing)}>{editing?'Hide editor':'Edit'}</button>}
 <button onClick={()=>downloadText(text,'workspace.txt','text/plain')}>Export</button></div>
 <div className={'ref-panes '+(mode==='Compare'||mode==='Changes'?'ref-compare':'')}>
 {mode==='Terminal'?<Terminal/>:mode==='Compare'?<><div><MarkdownContent content={text}/></div><div>{version?<MarkdownContent content={version}/>:'Choose a reply above.'}</div></>:mode==='Changes'?<><div><strong>Original</strong><pre>{original}</pre></div><div><strong>Edited</strong><pre>{text}</pre></div></>:<>
 {editing&&<textarea aria-label="Workspace editor" value={text} onChange={e=>write(e.target.value)} placeholder="Write or paste here…" spellCheck={mode==='Document'}/>}
 <div>{mode==='Markup'?markup(text):<MarkdownContent content={mode==='Code'?'\x60\x60\x60ts\n'+text+'\n\x60\x60\x60':text}/>}</div>
 </>}
 </div>
 <small>{mode==='Markup'?'Static HTML and JSX only. Scripts are disabled. ':''}Export before switching chats. Edits stay in this view.</small>
 </aside>
}
