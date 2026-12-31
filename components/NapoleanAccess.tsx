'use client'
import {useEffect,useState} from 'react'
import {FolderSearch, Globe2, PanelsTopLeft, ShieldCheck} from 'lucide-react'
import {Dialog,DialogContent,DialogTitle,DialogDescription} from './ui/dialog'
import {Button} from './ui/button'

const options=[
  ['files',FolderSearch,'Find files by type and size','Search file types, sizes and paths in Documents, Downloads, Desktop, Pictures, Music and Videos. No file contents.'],
  ['apps',PanelsTopLeft,'Open apps and folders','Launch Calculator, Notepad, Paint, Explorer and folders. Review matching windows once per task or use windows shared with Yuri.'],
  ['web',Globe2,'Search and shop online','Send search terms to Google or Amazon in your default browser. Review multi-step tasks separately. You complete checkout.']
] as const
const none={files:false,apps:false,web:false}
type Access=typeof none
export function NapoleanAccess({initial,close}:{initial?:boolean;close:()=>void}){
  const [values,change]=useState<Access>(none)
  const [ready,setReady]=useState(false)
  const [busy,setBusy]=useState(false)
  const [error,report]=useState('')
  useEffect(()=>{
    let active=true
    window.yuri?.napoleanAccess?.().then(({files,apps,web})=>{
      if(active){change({files,apps,web});setReady(true)}
    }).catch(()=>report('Access settings are unavailable.'))
    return ()=>{active=false}
  },[])
  async function save(value:Access){
    if(busy||!window.yuri?.napoleanAccess)return
    setBusy(true)
    try{
      await window.yuri.napoleanAccess(value)
      close()
    }catch{report('Focus this window and try saving again.');setBusy(false)}
  }
  function dismiss(){
    if(busy)return
    if(initial && ready && !error)void save(none)
    else close()
  }
  return <Dialog open onOpenChange={open=>{if(!open)dismiss()}}>
    <DialogContent className="max-h-[92dvh] max-w-[520px] overflow-y-auto">
      <div className="flex items-center gap-2 text-xs font-medium text-primary"><ShieldCheck size={17}/> X1 Chat · Windows</div>
      <DialogTitle className="text-2xl">Napolean access</DialogTitle>
      <DialogDescription>Choose what typed requests and Yuri voice commands may do on this PC. Change access anytime under Settings → Yuri.</DialogDescription>
      <div className="divide-y rounded-2xl border">
        {options.map(([key,Icon,label,hint])=><label key={key} className="flex cursor-pointer items-start gap-3 p-4 text-sm">
          <Icon className="mt-0.5 shrink-0 text-primary" size={18}/>
          <span className="flex-1"><strong>{label}</strong><span className="mt-1 block text-xs leading-5 text-muted-foreground">{hint}</span></span>
          <input type="checkbox" className="mt-1 size-4 accent-primary" disabled={!ready||busy} checked={values[key]} onChange={e=>change({...values,[key]:e.target.checked})}/>
        </label>)}
      </div>
      <p className="text-xs leading-5 text-muted-foreground">Try “@Napolean Find PDFs over 10 MB in Documents”. Results stay in the chat. Use Temporary chat for private searches. Microphone and screen sharing stay separate.</p>
      {error&&<p role="alert">{error}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" disabled={busy} onClick={dismiss}>{initial?'Skip':'Cancel'}</Button>
        <Button variant="outline" disabled={busy||!ready} onClick={()=>save(values)}>Save choices</Button>
        <Button disabled={busy||!ready} onClick={()=>save({files:true,apps:true,web:true})}>Allow all three</Button>
      </div>
    </DialogContent>
  </Dialog>
}
