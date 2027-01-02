'use client'
import { useCallback, useEffect, useState } from 'react'
import { Check, ChevronDown, Cpu, Download } from 'lucide-react'
import {useDesk,saveDesk} from '@/lib/workspace'
import {useApi,selectApi} from '@/lib/api-models'
import { useStore } from '@/store'
import { Button } from './ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog'

export type ModelProgress = { id: string; stage: string; received: number; total: number }
type Choice = { id: string; bytes: number; ram: number; repo: string; cached: boolean; active: boolean; reason: string; vision: boolean; partial?: number }
export type Library = {
  rows: Choice[]
  recommended: string
  machine: { total: number; free: number; cores: number; disk: number; gpu: string }
  phase?: ModelProgress
  hardware?: {mode:string;backend:string;fallback:boolean;devices:{id:string;name:string;free:number;blocked?:string}[];sample?:{speed:number;ms:number}}
}
const size = (n: number) => n < 1024 ** 3 ? Math.round(n / 1048576) + ' MiB' : (n / 1024 ** 3).toFixed(1) + ' GiB'

export function ModelPicker() {
  const {items,selected}=useApi()
  const temporary=useStore(s=>s.activeId?.startsWith('temp-'))
  const api=temporary?undefined:selected
  const chatBusy=useStore(s=>!!s.replies[s.activeId || ""])
  const auto=useDesk(s=>s.autoLocal)
  const [filter,filterBy]=useState('All')
  const [routing,route]=useState(false)
  const { selectedModel, setSelectedModel, generating } = useStore()
  const [open, setOpen] = useState(false)
  const [info, setInfo] = useState<Library>()
  const [progress, setProgress] = useState<ModelProgress | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const refresh = useCallback(async () => {
    try {
      const data = await window.yuri?.modelLibrary?.()
      if (!data) return
      setInfo(data)
      setProgress(data.phase || null)
      const current = data.rows.find(m => m.active)
      if (current && !data.phase && useStore.getState().hydrated) setSelectedModel(current.id)
    } catch { setError('Could not check local models. Try again.') }
  }, [setSelectedModel])

  useEffect(() => {
    if (!window.yuri?.modelLibrary) return
    if(window.yuri.apiModels)void window.yuri.apiModels({op:'list'}).then(r=>{if(r?.items)useApi.setState({items:r.items})}).catch(()=>{})
    const off = window.yuri.onModelProgress(value => {
      setProgress(value)
      useStore.setState({ changingModel: !!value })
      if (!value) void refresh()
    })
    void refresh()
    return off
  }, [refresh])
  async function choose(id: string) {
    if (!window.yuri || generating || busy || progress) return
    setBusy(true); setError('')
    useStore.setState({ changingModel: true })
    try {
      const result = await window.yuri.selectModel(id)
      if (result.id) setSelectedModel(result.id)
      if (result.error) setError(result.error)
      else {saveDesk({autoLocal:false});selectApi(); setOpen(false)}
    } catch { setError('Could not switch models. Reopen X1 Chat to try again.') }
    finally {
      useStore.setState({ changingModel: false })
      setBusy(false)
      await refresh()
    }
  }
  async function manage(op:string,id?:string) {
    if(!window.yuri || busy || generating || progress)return
    setBusy(true);setError('')
    try{
      const result=await window.yuri.manageModel({op,id})
      if(result.error)setError(result.error)
      await refresh()
    }catch{setError('Check your local model and try again.')}
    finally{setBusy(false)}
  }
  if (!info && !error && !items.length) return null
  const hw=info?.hardware
  const percent = progress ? Math.floor(progress.received * 100 / progress.total) : 0
  const machine = info?.machine
  return <>
    <button type="button" className="model-picker" aria-label="Choose model" aria-haspopup="dialog"
      title={progress ? progress.stage + ' ' + progress.id : 'Choose model'} onClick={() => { setOpen(true); void refresh() }}>
      <Cpu size={16} /><span>{progress ? progress.stage + ' ' + percent + '%' : api?.model||((auto?"Auto · ":"")+selectedModel)}</span><ChevronDown size={13} />
    </button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-h-[90dvh] max-w-[600px] overflow-y-auto">
        <DialogTitle>Choose model</DialogTitle>
        <DialogDescription>Yuri uses the local model. API models are available for text chats.</DialogDescription>
        <div className="grid gap-2 rounded-xl border p-3 text-sm">
          <div className="flex items-center justify-between gap-3"><strong>API models</strong>
            <Button size="sm" variant="outline" onClick={()=>{setOpen(false);window.dispatchEvent(new Event(temporary?'x1-api':'x1-chat-api'))}}>Manage APIs</Button></div>
          {temporary?<p>Temporary chats only use local models.</p>:<>
            <p className="text-xs text-muted-foreground">API models send text and selected skill instructions to the provider. Charges may apply.</p>
            {items.map(m=><Button key={m.id} variant="outline" disabled={chatBusy || busy || !!progress || api?.id===m.id}
              onClick={()=>{selectApi(m);setOpen(false)}}><span className="truncate">{m.host} · {m.model}</span>{api?.id===m.id&&<Check/>}</Button>)}
          </>}
          {api && <Button variant="outline" disabled={chatBusy || busy || !!progress} onClick={()=>{selectApi();setOpen(false)}}>Use local model</Button>}
        </div>
        <div className="flex flex-wrap items-center justify-between"><strong>Local models</strong>
          <Button size="sm" disabled={busy||generating||!!progress} variant="outline" onClick={()=>manage('import')}>Import GGUF</Button>
        </div>
        <p className="text-xs text-muted-foreground">Import copies a trusted single-file text model onto this PC. Compatibility is checked when you load it. Keep the original.</p>
        <label className="flex items-start gap-3 rounded-xl border p-3 text-sm"><input type="checkbox" className="mt-1 accent-primary" checked={auto&&!api} disabled={busy||generating||!!progress} onChange={e=>{if(e.target.checked)selectApi();saveDesk({autoLocal:e.target.checked})}}/><span>Auto · Installed models only<small className="mt-1 block text-muted-foreground">Use a small model for quick questions, the recommended fit for complex work and vision for images. No automatic downloads.</small></span></label>
        {info?.recommended&&<div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span>Best fit for this PC · {info.recommended}</span>
          <Button variant="outline" size="sm" disabled={busy||generating||!!progress||routing} onClick={async()=>{
            route(true)
            try{const best=info.rows.find(m=>m.id===info.recommended)
             if(best?.cached&&!best.reason)await choose(best.id)
             else setError('Download the recommended model below to use it.')
            }finally{route(false)}
          }}>Use best fit</Button>
        </div>}
        {machine && <div className="rounded-xl bg-secondary/60 p-3 text-[13px] leading-relaxed">
          <strong>{size(machine.total)} RAM · {size(machine.free)} available · {machine.cores} CPU threads</strong>
          <progress className="ref-model-meter" aria-label="RAM in use" max={machine.total||1} value={Math.max(0,machine.total-machine.free)}/>
          <p className="text-muted-foreground">{size(machine.disk)} free disk space · Graphics · {machine.gpu}</p>
          <p>{size(info?.rows.reduce((n,m)=>n+(m.cached?m.bytes:m.partial||0),0)||0)} used by models · Only 0.8B supports images.</p>
          {hw && <fieldset disabled={busy||generating||!!progress} className="mt-2 border-t pt-2">
            <label className="flex flex-wrap items-center justify-between gap-2">Processor on next launch
              <select className="max-w-full rounded border bg-background p-1" value={hw.mode} onChange={e=>manage('processor',e.target.value)}>
                <option value="auto">Automatic</option><option value="cpu">CPU</option>
                {hw.devices.map(d=><option key={d.id} disabled={!!d.blocked} value={d.id}>{d.id} · {d.name}</option>)}
              </select>
            </label>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <span>Running on {hw.backend}{hw.sample && ' · '+hw.sample.speed+' tokens/s'}</span>
              <Button size="sm" variant="outline" onClick={()=>manage('benchmark')}>{busy&&!progress?'Working…':'Test speed'}</Button>
            </div>
            {hw.devices.map(d=>d.blocked&&<p key={d.id}>{d.blocked}</p>)}
            {hw.fallback && <p>GPU processing stopped. X1 switched to CPU. Update your graphics driver before trying again.</p>}
            {!hw.devices.length && <p>No compatible Vulkan GPU detected.</p>}
          </fieldset>}
        </div>}
        {progress && <div role="status" className="grid gap-2 rounded-xl border p-3 text-sm">
          <div>{progress.stage} {progress.id} · {percent}%</div>
          <progress className="w-full accent-primary" max={progress.total} value={progress.received} />
          <div className="flex items-center justify-between">{size(progress.received)} of {size(progress.total)}
            {progress.stage === 'Downloading' && <Button variant="outline" size="sm" onClick={() => window.yuri?.cancelModel()}>Pause</Button>}
          </div>
        </div>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {generating && <p className="text-sm">Finish this response before switching.</p>}
        {info&&<><div className="ref-filters">{['All','Ready','Vision','Text','Installed'].map(t=><button key={t} aria-pressed={filter===t} onClick={()=>filterBy(t)}>{t}</button>)}</div>
</>}
        <div className="ref-models">
          {info?.rows.filter(m=>filter==='All'||(filter==='Installed'?m.active||m.cached:filter==='Ready'?!m.reason:filter==='Vision'?m.vision:!m.vision)).map(m => <div className="flex flex-wrap items-center justify-between gap-2 py-3" key={m.id}>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-sm font-medium">{m.id}
                {info.recommended === m.id && <span className="text-xs text-primary">Recommended</span>}
              </div>
              <p className="text-xs text-muted-foreground">{m.repo.split('/')[0]} · {size(m.bytes)} · {m.vision ? 'Text and images' : 'Text only'}</p>
              <p className="text-xs text-muted-foreground">{m.ram?m.ram+' GB RAM':'Imported model'} · {m.vision?'Pictures and everyday chat':m.bytes<3e9?'Quick drafts and summaries':m.bytes<10e9?'Writing and code review':'Detailed analysis · higher compute'}</p>
              {m.reason && <p className="text-xs text-muted-foreground">{m.reason}</p>}
              {!!m.partial && <p className="text-xs">{size(m.partial)} downloaded · select Download to resume</p>}
              {!m.active&&!m.vision&&(m.cached||!!m.partial)&&<button className="text-xs text-muted-foreground underline" disabled={busy||generating||!!progress} onClick={()=>manage('remove',m.id)}>Remove from PC</button>}
            </div>
            <Button size="sm" variant="outline" aria-label={(m.active ? 'Active ' : m.cached ? 'Use ' : 'Download ') + m.id}
              disabled={m.active || !!m.reason || generating || busy || !!progress} onClick={() => choose(m.id)}>
              {m.active ? <><Check />Active</> : m.cached ? 'Use model' : <><Download />Download</>}
            </Button>
          </div>)}
        </div>
      </DialogContent>
    </Dialog>
  </>
}
