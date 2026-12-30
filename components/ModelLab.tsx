'use client'
import {useEffect,useRef,useState} from 'react'
import {useStore} from '@/store'
import {useDesk,saveDesk} from '@/lib/workspace'
import {meter,estimate} from '@/lib/usage'
import {askApi,useApi} from '@/lib/api-models'
import {Button} from './ui/button'

export function Usage(){
 const v=meter(useDesk(s=>s.meter))
 return <div className="space-y-4 text-sm">
  <div className="grid grid-cols-3 gap-2 rounded-xl bg-secondary p-4">
   <span>{v.calls} requests</span><span>~{v.input+v.output} tokens</span><span>{v.price?'~$'+estimate(v).toFixed(4):'Price unset'}</span>
  </div>
  <p>{v.month} UTC · Combined text API usage on this PC. Counts attempted requests. Token estimates use four UTF-8 bytes per token.</p>
  {([['limit','Monthly request limit'],['price','Blended USD per million tokens'],['budget','Monthly USD threshold']] as const).map(([key,label])=>
   <label key={key} className="flex items-center justify-between gap-2">{label}<input type="number" min="0" step={key==='limit'?1:0.01} defaultValue={v[key]} className="w-24 rounded-lg border bg-background p-2" onChange={e=>{
    const value=Number(e.target.value)
    if(Number.isFinite(value)&&value>=0)saveDesk({meter:{...v,[key]:key==='limit'?Math.floor(value):value}})
   }}/></label>)}
  <p className="text-xs text-muted-foreground">Zero disables a limit. The cost threshold blocks the next request based on estimated spend. A reply can exceed it. Use your provider’s billing controls for a hard spending cap.</p>
 </div>
}

async function localAnswer(model:string,text:string,signal:AbortSignal){
 const res=await fetch('/api/chat',{method:'POST',signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({model,cache:false,messages:[{role:'user',content:text}],options:{num_predict:600}})})
 if(!res.ok)throw Error('The local model is unavailable.')
 const rows=(await res.text()).trim().split('\n').map(s=>JSON.parse(s))
 if(!rows.at(-1)?.done||rows.some(row=>row.error))throw Error('Incomplete local answer.')
 return rows.map(row=>row.message?.content||'').join('')
}

export function Compare(){
 const current=useStore(s=>s.selectedModel)
 const temp=useStore(s=>s.activeId?.startsWith('temp-'))
 const apis=useApi(s=>s.items)
 const [models,list]=useState<string[]>([])
 const [ids,choose]=useState(['local:'+current,''])
 const [prompt,type]=useState('')
 const [answers,set]=useState(['',''])
 const [status,show]=useState('')
 const [busy,wait]=useState(false)
 const job=useRef<AbortController>()
 useEffect(()=>{
  void window.yuri?.modelLibrary?.().then(r=>list(r?.rows.filter(m=>m.cached&&!m.reason).map(m=>m.id)||[])).catch(()=>{})
  return ()=>job.current?.abort()
 },[])
 const options=[...Array.from(new Set([current,...models])).filter(Boolean).map(id=>({id:'local:'+id,name:id+' · local'})),...(temp?[]:apis.map(m=>({id:m.id,name:m.model+' · '+m.host})))]
 const cloud=ids.some(id=>id&&!id.startsWith('local:'))
 async function run(){
  const ctrl=new AbortController();job.current=ctrl
  wait(true);set(['',''])
  let engine=current
  async function switchLocal(id:string){
   if(engine===id)return
   if(!window.yuri||!models.includes(id)&&id!==current)throw Error('Choose an installed model.')
   const result=await window.yuri.selectModel(id)
   if(result.id){engine=result.id;useStore.getState().setSelectedModel(engine)}
   if(result.error||engine!==id)throw Error(result.error||'Could not switch models.')
  }
  try{
   for(const [i,id] of ids.entries()){
    ctrl.signal.throwIfAborted()
    const api=apis.find(a=>a.id===id)
    show('Running '+(i+1)+' of 2…')
    const start=performance.now()
    if(!api)await switchLocal(id.slice(6))
    ctrl.signal.throwIfAborted()
    const reply=api&&!temp?await askApi(api,[{role:'user',content:prompt}],ctrl.signal):await localAnswer(engine,prompt,ctrl.signal)
    set(old=>old.map((v,n)=>n===i?reply+'\n\n'+((performance.now()-start)/1000).toFixed(1)+' s':v))
   }
   show('Comparison complete')
  }catch(e){show(ctrl.signal.aborted?'Stopped':(e as Error).message)}
  finally{
   try{await switchLocal(current)}catch{show('Check the active model. X1 could not restore '+current+'.')}
   wait(false)
  }
 }
 const locked=useStore(s=>s.generating||s.changingModel)
 return <div className="space-y-3 text-sm">
  <textarea className="w-full rounded-xl border bg-background p-3" rows={3} placeholder="Ask both models the same question…" maxLength={3000} value={prompt} disabled={busy} onChange={e=>type(e.target.value)}/>
  <div className="grid gap-3 sm:grid-cols-2">{ids.map((id,i)=><div className="min-w-0" key={i}>
   <select className="w-full rounded-lg border bg-background p-2" aria-label={'Model '+(i+1)} value={id} disabled={busy} onChange={e=>choose(ids.map((v,j)=>j===i?e.target.value:v))}><option value="">Choose model</option>{options.map(m=><option value={m.id} key={m.id}>{m.name}</option>)}</select>
   <div className="mt-2 max-h-72 min-h-28 overflow-auto whitespace-pre-wrap rounded-xl bg-secondary p-3 [overflow-wrap:anywhere]">{answers[i]||'Answer '+(i+1)}</div>
  </div>)}</div>
  <p className="text-muted-foreground">{cloud?'Only this prompt goes to the selected API providers. Charges may apply.':'Local models run one at a time. X1 will try to restore your original model.'} {options.length<2?'Install another model or connect a text API in Settings.':''}</p>
  {busy?<Button onClick={()=>job.current?.abort()}>Stop</Button>:<Button disabled={locked||!prompt.trim()||ids[0]===ids[1]||ids.some(id=>!options.some(m=>m.id===id))} onClick={()=>void run()}>{cloud?'Send and compare':'Compare locally'}</Button>}
  <p role="status">{status}</p>
 </div>
}
