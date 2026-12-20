import {useEffect,useState} from 'react'
import {Globe,Square} from 'lucide-react'

export function WebProgress(){
  const [state,show]=useState<{message:string;index?:number;total?:number;log:string[]}>()
  useEffect(()=>window.yuri?.onWeb(s=>show(s.finished?undefined:s)),[])
  if(!state)return null
  return <section className="mx-auto mt-2 w-[94%] max-w-2xl rounded-xl border bg-muted/50 px-4 py-3 text-sm" aria-live="polite">
    <div className="flex items-center gap-2"><Globe size={16}/>
      <strong className="flex-1">Browser task {state.total?' · '+state.index+' of '+state.total:''}</strong>
      <button className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs hover:bg-background" onClick={()=>void window.yuri?.cancelWeb()}><Square size={12}/>Stop task</button>
    </div>
    <p className="mt-1 truncate text-muted-foreground">{state.message}</p>
    {state.total&&<progress className="mt-2 h-1 w-full accent-orange-500" value={state.log.length} max={state.total}/>}
  </section>
}
