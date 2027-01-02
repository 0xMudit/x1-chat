'use client'
import {useEffect,useState} from 'react'
import {useLook,setLook} from "@/lib/refined"
import {Star,Bookmark,Command,FileText,Mic,Search,Upload} from 'lucide-react'
import {useStore} from '@/store'
import {saveDesk,useDesk} from '@/lib/workspace'
import {downloadText} from '@/lib/utils'
import {ExportOffice,Spreadsheet} from './Office'
import {Today,Privacy,GoogleDraft} from './Today'
import {Reminders,useReminders} from './Reminders'
import {wordDocument} from '@/lib/calendar'
import {Compare,Usage} from './ModelLab'
import {notify} from '@/lib/dialogs'
import {Button} from './ui/button'
import {Dialog,DialogTitle,DialogDescription,DialogContent} from './ui/dialog'

const open=(name:string)=>window.dispatchEvent(new Event(name))
const insert=(text:string)=>window.dispatchEvent(new CustomEvent('x1-compose',{detail:text}))
const escape=(text:string)=>text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const html=(text:string)=>'<!doctype html><meta charset="utf-8"><title>X1 Chat</title><style>body{margin:5% auto;max-width:46rem;font:16px/1.65 system-ui;white-space:pre-wrap;overflow-wrap:anywhere}</style>'+escape(text)
function preview(source:string){
  // Copy only static layout and typography. Drop navigation, active elements and URL attributes.
  const template=document.createElement('template')
  template.innerHTML=source
  const allowed='article aside blockquote b strong br button code div em footer h1 h2 h3 h4 h5 header hr i li main nav ol p pre section small span table tbody thead td th tr ul style'.split(' ')
  for(const node of template.content.querySelectorAll('*')){
    if(!allowed.includes(node.localName)||node.namespaceURI!=='http://www.w3.org/1999/xhtml'){node.remove();continue}
    for(const attr of Array.from(node.attributes))if(!['class','style','id'].includes(attr.name))node.removeAttribute(attr.name)
  }
  return '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'">'+template.innerHTML
}

export function ChatTools(){
  useReminders()
  const favorites=useLook(s=>s.favorites)
  const [page,show]=useState('')
  const [query,search]=useState('')
  const [text,change]=useState('')
  const [source,setSource]=useState('')
  const [previewing,toggle]=useState(false)
  const [recording,record]=useState(false)
  const id=useStore(s=>s.activeId)
  const chat=useStore(s=>s.chats.find(c=>c.id===s.activeId))
  const {snippets,accent,compact}=useDesk()
  const temporary=id?.startsWith('temp-')
  const transcript=page!=='Commands'?'':chat?.messages.map(m=>(m.role==='user'?'You':'X1 Chat')+'\n'+m.content).join('\n\n')||''
  useEffect(()=>{
    const root=document.documentElement
    root.dataset.accent=accent
    root.dataset.compact=String(compact)
  },[accent,compact])
  useEffect(()=>{
    const menu=(e:Event)=>{const detail=(e as CustomEvent).detail;search(detail?.favorite||'');show(detail==='today'?'Daily briefing':'Commands')}
    const canvas=(e:Event)=>{
      const body=(e as CustomEvent<string>).detail
      change(body.match(/\x60{3}(?:html|css|javascript|ts|python)?\s*\n([\s\S]*?)\x60{3}/i)?.[1]||body)
      setSource(body);toggle(false);show('Canvas')
    }
    const review=()=>{show('');open('x1-yuri')}
    window.addEventListener('x1-routine',review)
    window.addEventListener('x1-commands',menu)
    window.addEventListener('x1-canvas',canvas)
    return ()=>{window.removeEventListener('x1-routine',review);window.removeEventListener('x1-commands',menu);window.removeEventListener('x1-canvas',canvas)}
  },[])
  useEffect(()=>{show('');change('');setSource('')},[id])
  function run(fn:()=>void){show('');requestAnimationFrame(fn)}
  async function dictate(){
    if(recording||!window.yuri)return
    const input=document.querySelector('#promptInput')
    record(true)
    try{
      const heard=await window.yuri.dictate()
      if(input!==document.querySelector('#promptInput'))return
      if(heard.text)run(()=>insert(heard.text!))
      else void notify('Dictation',heard.error||'No speech detected. Try again.')
    }catch{void notify('Dictation','Check microphone access and try again.')}
    finally{record(false)}
  }
  const commands=[
    {name:'Open Studio',action:()=>run(()=>open('x1-studio'))},
    {name:'Napolean task',action:()=>run(()=>insert('/napolean '))},
    {name:'Split workspace',action:()=>run(()=>open('x1-split'))},
    {name:'Prompt library & bookmarks',action:()=>show('Library')},
    {name:'Compare models',action:()=>show('Compare models')},
    {name:'API usage and limits',action:()=>show('API usage')},
    {name:'Reminders and calendar',action:()=>show('Reminders')},
    {name:'Daily briefing',action:()=>show('Daily briefing')},
    {name:'Privacy center and memory',action:()=>show('Privacy center')},
    {name:'Analyze spreadsheet · Excel or CSV',action:()=>show('Analyze spreadsheet')},
    {name:'Gmail draft and Google Calendar',action:()=>show('Google drafts')},
    {name:'New canvas',action:()=>{change('');setSource('');toggle(false);show('Canvas')}},
    {name:'Deep research',action:()=>run(()=>insert('Deep research on '))},
    {name:recording?'Listening…':'Dictate a prompt',action:dictate},
    {name:'Manage API models',action:()=>run(()=>open('x1-api'))},
    {name:'Yuri settings',action:()=>run(()=>open('x1-yuri'))},
    {name:'Manage skills',action:()=>run(()=>open('x1-skills'))},
    {name:'Manage plugins',action:()=>run(()=>open('x1-plugins'))},
    ...(transcript?[
      {name:'Export chat as text',action:()=>downloadText(transcript,'chat.txt','text/plain')},
      {name:'Export chat as HTML',action:()=>downloadText(html(transcript),'chat.html','text/html')},
      {name:'Print chat or save PDF',action:()=>run(()=>window.print())},
    ]:[])
  ].filter(c=>c.name.toLowerCase().includes(query.toLowerCase().trim()))
  function save(body:string){
    const value=body.trim()
    if(!value||value.length>12000||temporary)return
    saveDesk({snippets:[value,...snippets.filter(s=>s!==value)].slice(0,50)})
    show('Library')
  }
  return <Dialog open={!!page} onOpenChange={v=>{if(!v&&!recording)show('')}}>
    <DialogContent className={'max-h-[88vh] overflow-auto '+(page==='Canvas'||page==='Compare models'?'max-w-5xl':'max-w-lg')}>
      <DialogTitle className="flex items-center gap-2"><Command size={19} className="text-primary"/>{page}</DialogTitle>
      <DialogDescription>{page==='Reminders'?'Saved separately from chats on this PC. Alerts appear in X1 while open or when you return. Export an event for another calendar.':page==='Compare models'?'Run a single prompt without chat history. Answers disappear when you close this view.':page==='API usage'?'Manage usage across your connected providers.':page==='Canvas'?'Edit a working copy. Export or insert it before closing.':page==='Library'?'Your last 50 saved prompts and replies on this PC.':page==='Commands'?'Choose a tool or type to filter. Ctrl+K opens this menu.':'From your workspace on this PC.'}</DialogDescription>
      {page==='Daily briefing'&&<Today close={()=>show('')}/>}
      {page==='Privacy center'&&<Privacy close={()=>show('')}/>}
      {page==='Analyze spreadsheet'&&<Spreadsheet/>}
      {page==='Google drafts'&&<GoogleDraft/>}
      {page==='Reminders'&&<Reminders/>}
      {page==='Compare models'&&<Compare/>}
      {page==='API usage'&&<Usage/>}
      {page==='Commands'&&<>
        <label className="flex items-center gap-2 rounded-xl border px-3"><Search size={16}/><input autoFocus aria-label="Search commands" placeholder="Find a command…" className="w-full bg-transparent py-3 outline-none" value={query} onChange={e=>search(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!recording&&!e.nativeEvent.isComposing)commands[0]?.action()}}/></label>
        <div>{commands.map(c=><div className="flex items-center" key={c.name}><button className="flex w-full items-center gap-3 rounded-xl p-2 text-left text-sm hover:bg-accent" disabled={recording} onClick={c.action}>{/Dictate|Listening/.test(c.name)?<Mic size={16}/>:<FileText size={16}/>}{c.name}</button>{!c.name.startsWith('Listening')&&<button className="p-2 text-muted-foreground" aria-label={'Favorite '+c.name} aria-pressed={favorites.includes(c.name)} onClick={()=>setLook({favorites:favorites.includes(c.name)?favorites.filter(k=>k!==c.name):[c.name,...favorites].slice(0,6)})}><Star size={15} fill={favorites.includes(c.name)?'currentColor':'none'}/></button>}</div>)}
          {!commands.length&&<p className="text-sm text-muted-foreground">No commands match.</p>}</div>
      </>}
      {page==='Library'&&<>
        {!temporary&&<Button variant="outline" onClick={()=>{setSource('');change('');toggle(false);show('Canvas')}}>Create a saved prompt</Button>}
        {snippets.map((s,i)=><div key={i} className="flex items-center gap-2 border-b pb-2"><button className="min-w-0 flex-1 truncate text-left text-sm" onClick={()=>run(()=>insert(s))} title={s}>{s}</button>
          <Button size="sm" variant="ghost" onClick={()=>saveDesk({snippets:snippets.filter((_,n)=>n!==i)})}>Remove</Button></div>)}
        {!snippets.length&&<p className="text-sm text-muted-foreground">Open a reply in Canvas to bookmark it here.</p>}
      </>}
      {page==='Canvas'&&<>
        <div className="grid gap-3 md:grid-cols-2">
          <textarea className="h-[45vh] w-full resize-none rounded-xl border bg-background p-4 font-mono text-sm" aria-label="Canvas editor" value={text} placeholder="Start writing…" onChange={e=>change(e.target.value)}/>
          {previewing?<iframe title="Static HTML preview" className="h-[45vh] w-full rounded-xl bg-white" sandbox="" srcDoc={preview(text)}/>:<div className="h-[45vh] overflow-auto whitespace-pre-wrap rounded-xl bg-muted p-4 text-sm [overflow-wrap:anywhere]">{source||'Your draft stays here until you close Canvas. Preview HTML to see a static page.'}</div>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={()=>run(()=>insert(text))} disabled={!text.trim()}>Insert into chat</Button>
          {!temporary&&<Button variant="outline" disabled={!text.trim()||text.length>12000} onClick={()=>save(text)}><Bookmark size={16}/>Save to library</Button>}
          <Button variant="outline" onClick={()=>toggle(!previewing)}>{previewing?'Original':'Preview HTML'}</Button>
          <ExportOffice text={text}/>
          <Button variant="outline" disabled={!text.trim()} onClick={()=>downloadText(wordDocument(text),'document.rtf','application/rtf')}>Export for Word</Button>
          <Button variant="outline" onClick={()=>downloadText(text,'canvas.txt','text/plain')}><Upload size={16}/>Export text</Button>
        </div>
      </>}
    </DialogContent>
  </Dialog>
}
