import { confirmAction } from '@/lib/dialogs'
import {useState} from 'react'
import {Workflow} from 'lucide-react'
import {Button} from './ui/button'
import {Dialog,DialogContent,DialogTitle,DialogDescription} from './ui/dialog'
import {useStore} from '@/store'
import {useDesk,saveDesk} from '@/lib/workspace'
export const starters:Record<string,string>={
 'Research · Save notes':'Search Google for {topic} and download notes',
 'Browser · Multi-step task':'Browser task in {browser}: open {website} then {steps}',
 'Browser · Read and save':'Browser task in {browser}: open {website} then summarize then save notes',
 'Browser · Continue':'Continue browser: {steps}',
 'Browser · Close task window':'Close task browser',
 'Browser · Search':'Search Google for {topic}',
 'Browser · Navigate':'{browser action}',
 'Browser · Open':'Open {browser}',
 'Study · Explain':'Explain {topic} at a {level} level. Include an example, three key points and a practice question.',
 'Study · Quiz':'Write five practice questions on {topic}. Put the answers after the questions.',
 'Writing · Draft':'Draft a {tone} email to {audience} about {topic}. Do not send it.',
 'Writing · Summarize':'Summarize the following material in {format}. Keep names and numbers accurate.\n{material}',
 'Code · Review':'Review the following code for correctness. Explain one improvement and suggest tests.\n{code}',
 'Planning · Break down a task':'Turn {goal} into a practical plan for {time}. Start with the first three actions.'
}
const actions:Record<string,string>={
 'Apps · Copy a field':'Copy {source field} from app one to {target field} in app two',
 'Apps · Summarize and transfer':'Summarize app one then paste into {target field} in app two',
 'Apps · Focus':'Switch to app {number}',
 'Windows · New note':'Take a note: {note}',
 'Windows · Open':'Open {app}'
}
export function expand(template:string,values:Record<string,string>){
 return template.replace(/\{([^{}\n]{1,40})\}/g,(_,key)=>Object.hasOwn(values,key)?values[key].trim():'')
}
export function Workflows({apply,yuri=false}:{apply:(v:string)=>void;yuri?:boolean}){
 const [open,setOpen]=useState(false),[id,setId]=useState(Object.keys(starters)[0]),[fields,fill]=useState<Record<string,string>>({})
 const d=useDesk(),generating=useStore(s=>!!s.replies[s.activeId||""])
 const options:Record<string,string>={...starters,...(yuri?actions:{}),...d.flows}
 const [pattern,edit]=useState(options[id])
 const names=Array.from(new Set(Array.from(pattern.matchAll(/\{([^{}\n]{1,40})\}/g),m=>m[1])))
 const [browser,pick]=useState('')
 const web=/^Search Google for /i.test(pattern)&&!/(?:in|on|using|with) (?:Brave|Firefox|Chrome)$/i.test(pattern)
 const template=pattern+(web&&browser?' in '+browser:'')
 const result=expand(template,fields)
 const [name,rename]=useState('')
 function load(key:string){pick('');setId(key);edit(options[key]||'');fill({});rename(key.startsWith('My · ')?key.slice(5):'')}
 return <Dialog open={open} onOpenChange={v=>{setOpen(v);fill({});if(v)load(id)}}>
 <button className="inline-flex items-center justify-center gap-1.5 rounded-full border px-3 py-1.5 text-xs hover:bg-accent" disabled={!yuri&&generating} onClick={()=>setOpen(true)}><Workflow size={14}/>Workflows</button>
 <DialogContent className="max-h-[88vh] overflow-auto sm:max-w-[570px]">
 <DialogTitle>Workflows</DialogTitle><DialogDescription>Customize a starter or save a new pattern. Use braces for values that change each time.</DialogDescription>
 <select className="rounded-lg border bg-background p-2 text-sm" aria-label="Workflow" value={id} onChange={e=>load(e.target.value)}>
 {Object.keys(options).map(o=><option key={o}>{o}</option>)}<option value="">New workflow</option></select>
 <textarea className="min-h-20 rounded-xl border bg-background p-3 text-sm" aria-label="Workflow template" value={pattern} maxLength={950} onChange={e=>edit(e.target.value)}/>
 <div className="flex gap-2"><input placeholder="Name your version" value={name} onChange={e=>rename(e.target.value)} maxLength={45} className="min-w-0 flex-1 rounded-lg border bg-background p-2 text-sm"/>
 <Button variant="outline" size="sm" disabled={!name.trim()||!pattern.trim()||template.length>950} onClick={async()=>{
 const key='My · '+name.trim()
 if(d.flows[key]&&!await confirmAction('Replace this pattern?', 'Replace', {kind:'danger',label:'Workflows',detail:key}))return
 saveDesk({flows:{...d.flows,[key]:template}});edit(template);pick('');setId(key)
 }}>Save pattern</Button>
 {d.flows[id]&&<button className="text-xs" onClick={async()=>{if(await confirmAction('Delete this workflow?', 'Delete', {kind:'danger',label:'Workflows',detail:id})){const flows={...d.flows};delete flows[id];saveDesk({flows});load(Object.keys(starters)[0])}}}>Delete</button>}</div>
 {web&&<label className="grid gap-1 text-xs">Open search in
 <select className="rounded-lg border bg-background p-2" value={browser} onChange={e=>pick(e.target.value)}>
 <option value="">Choose on confirmation</option>{['Firefox','Brave','Chrome'].map(b=><option key={b}>{b}</option>)}
 </select></label>}
 {names.map(n=>['browser','browser action'].includes(n)?<label key={n} className="grid gap-1 text-xs">{n}
 <select value={fields[n]||''} className="rounded-lg border bg-background p-2" onChange={e=>fill({...fields,[n]:e.target.value})}>
 <option value="">Choose {n}</option>{(n==='browser'?['Firefox','Brave','Chrome']:['scroll down','scroll up','go back','go forward','next tab','previous tab']).map(v=><option key={v}>{v}</option>)}
 </select></label>:<label className="grid gap-1 text-xs" key={n}>{n}<textarea rows={1} className="rounded-lg border bg-background p-2 text-sm" value={Object.hasOwn(fields,n)?fields[n]:''} maxLength={6000} placeholder={n==='topic'?'Urbanization':n==='website'?'example.org':n==='steps'?'click Learn more then summarize':n} onChange={e=>fill({...fields,[n]:e.target.value})}/></label>)}
 <div className="max-h-36 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-muted p-3 text-sm">{result}</div>
 <p className="text-xs text-muted-foreground">{/^(?:Browser task|Continue browser)/i.test(result)?'Use “then” between steps. Review the plan and approve interactions. The separate task window closes after 10 idle minutes.':/search google/i.test(result)?'Choose Firefox, Brave or Chrome. Google opens after approval. Notes use Wikipedia introductions and save to Downloads.':/app one|app two/i.test(result)?'Share both windows in Yuri before running. Check the app numbers.':'Only the pattern is saved to your workflow list. Check the filled request before sending.'}</p>
 <Button disabled={names.some(n=>!Object.hasOwn(fields,n)||!fields[n].trim())||!result.trim()||result.length>(yuri?1000:50000)} onClick={()=>{setOpen(false);fill({});apply(result)}}>Use in {yuri?'Yuri':'chat'}</Button>
 </DialogContent></Dialog>
}
