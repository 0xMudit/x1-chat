'use client'
import {useState} from 'react'
import {Sparkles} from 'lucide-react'
import {builtins, type Skill} from '@/lib/skills'
import {saveDesk,useDesk} from '@/lib/workspace'
import {confirmAction} from '@/lib/dialogs'
import {Button} from './ui/button'
import {Input} from './ui/input'
import {Textarea} from './ui/textarea'
import {Dialog, DialogTitle, DialogDescription, DialogContent} from './ui/dialog'

export function Skills({choose}:{choose?:(id:string)=>void}){
  const custom=useDesk(d=>d.skills)
  const [query,search]=useState('')
  const [group,filter]=useState('All')
  const [draft,set]=useState<Skill>()
  const items=custom.concat(builtins).filter(s=>(group==='All'||s.group===group) &&
    (s.name+' '+s.group+' '+s.instruction+' /'+s.id).toLowerCase().includes(query.trim().toLowerCase()))
  if(draft)return <div className="grid gap-3 py-3">
    <strong>{draft.id?'Edit skill':'Create a skill'}</strong>
    <Input aria-label="Skill name" placeholder="Name your skill" maxLength={50} value={draft.name} onChange={e=>set({...draft,name:e.target.value})}/>
    <Textarea aria-label="Skill instructions" rows={6} placeholder="Describe the task, tone and format of the answer." maxLength={1500} value={draft.instruction} onChange={e=>set({...draft,instruction:e.target.value})}/>
    <p className="text-xs text-muted-foreground">Instructions go to the selected model when you use this skill. Leave passwords and private information out.</p>
    <div className="flex flex-wrap gap-2">
      <Button disabled={!draft.name.trim()||!draft.instruction.trim()} onClick={()=>{
        const base='my-'+(draft.name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'skill')
        let id=draft.id||base
        for(let i=2;!draft.id&&custom.some(s=>s.id===id);i++)id=base+'-'+i
        saveDesk({skills:[{...draft,id,name:draft.name.trim(),instruction:draft.instruction.trim()},...custom.filter(s=>s.id!==id)]})
        set(undefined);filter('Mine');search('')
      }}>Save skill</Button>
      <Button variant="outline" onClick={()=>set(undefined)}>Cancel</Button>
      {draft.id && <Button variant="ghost" onClick={async()=>{
        if(await confirmAction('Delete '+draft.name+'?', 'Delete skill',{kind:'danger'})){
          saveDesk({skills:custom.filter(s=>s.id!==draft.id)});set(undefined)
        }
      }}>Delete</Button>}
    </div>
  </div>
  return <div className="grid min-w-0 gap-3 py-2">
    <div className="flex flex-wrap gap-2">
      <Input className="min-w-36 flex-1" aria-label="Search skills" placeholder="Find a skill…" value={query} onChange={e=>search(e.target.value)}/>
      <select aria-label="Domain" className="rounded-lg border bg-background px-2 text-sm" value={group} onChange={e=>filter(e.target.value)}>
        {Array.from(new Set(['All','Mine',...builtins.map(s=>s.group)])).map(g=><option key={g}>{g}</option>)}
      </select>
      <Button variant="outline" onClick={()=>set({id:'',name:'',group:'Mine',instruction:''})}>New skill</Button>
    </div>
    <div className="max-h-[52vh] divide-y overflow-y-auto rounded-xl border px-3">
      {!items.length && <p className="py-4 text-sm">No skills here yet. Try another search or create a skill.</p>}
      {items.map(s=><div key={s.id} className="flex items-center gap-2 py-3">
        <div className="min-w-0 flex-1 text-sm [overflow-wrap:anywhere]">
          <strong>{s.name}</strong> <span className="text-xs text-primary">/{s.id}</span>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{s.instruction}</p>
        </div>
        {s.group==='Mine' && <Button variant="ghost" size="sm" onClick={()=>set(s)}>Edit</Button>}
        {choose && <Button size="sm" variant="outline" aria-label={'Use '+s.name} onClick={()=>choose(s.id)}>Use</Button>}
      </div>)}
    </div>
  </div>
}

export function SkillPicker({insert}:{insert:(text:string)=>void}){
  const [open,show]=useState(false)
  return <>
    <button type="button" className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary" title="Skills and commands" aria-label="Skills and commands" onClick={()=>show(true)}><Sparkles size={17}/></button>
    <Dialog open={open} onOpenChange={show}><DialogContent className="max-h-[90vh] max-w-[640px] grid-cols-[minmax(0,1fr)] overflow-auto">
      <DialogTitle>Skills</DialogTitle>
      <DialogDescription>Choose one of 100 skills or create your own. Add the task after the slash command.</DialogDescription>
      <Skills choose={id=>{show(false);insert('/'+id+' ')}}/>
      <Button variant="outline" onClick={()=>{show(false);insert('/cmd ')}}>Local terminal · /cmd</Button>
    </DialogContent></Dialog>
  </>
}
