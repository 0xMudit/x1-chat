'use client'
import { useEffect, useState } from 'react'
import { ArrowDownToLine, CircleCheck, RefreshCw, X } from 'lucide-react'
import { Popup } from './Popup'
import { Button } from '@/components/ui/button'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { useStore } from '@/store'
import type { UpdaterState } from '@/types/updater'

function useUpdater() {
  const [state, setState] = useState<UpdaterState>({ status: 'idle' })
  const [enabled, setEnabled] = useState(false)
  const generating = useStore(s => s.generating)
  useEffect(() => {
    const api = window.x1Updater
    if (!api) return
    setEnabled(true)
    let live = true
    let changed = false
    const off = api.onStatus(next => { changed = true; setState(next) })
    api.getState().then(s => { if (live && !changed && s) setState(s) }).catch(() => {})
    return () => { live = false; off() }
  }, [])
  const ready = state.status === 'downloaded'
  const action = () => {
    const api = window.x1Updater
    if (!api || (ready && useStore.getState().generating)) return
    void (ready ? api.update() : api.check()).catch(() => {
      setState({status:'error',error:'Could not reach the updater. Restart X1 Chat and try again.'})
    })
  }
  return {state, generating, ready, action, enabled}
}

export function UpdateButton({ standalone = false }: { standalone?: boolean }) {
  const {state, generating, ready, action, enabled} = useUpdater()
  const {status, version, progress} = state
  const [showCurrent, setShowCurrent] = useState(false)
  useEffect(() => {
    setShowCurrent(status === 'current')
    if (status !== 'current') return
    const timeout = setTimeout(() => setShowCurrent(false), 5000)
    return () => clearTimeout(timeout)
  }, [status])
  if (!enabled) return standalone ? <span className="text-sm text-muted-foreground">Available in the Windows app</span> : null
  const checking = status === 'checking'
  const downloading = status === 'downloading'
  const installing = status === 'installing'
  const current = status === 'current' && showCurrent
  const label = status==='paused'?'Resume update':ready ? 'Restart to update' : checking ? 'Checking for updates…'
    : downloading ? (progress === 100 ? 'Preparing update…' : 'Downloading '+(progress ?? 0)+'%')
    : installing ? 'Restarting…' : current ? 'You’re up to date' : status === 'error' ? 'Retry update check' : 'Check for updates'
  const Icon = current ? CircleCheck : ready || downloading ? ArrowDownToLine : RefreshCw
  if (standalone) return (
    <Button variant="outline" aria-label={label} disabled={checking || downloading || installing || (ready && generating)} onClick={action}>
      <Icon size={16} aria-hidden="true" /><span role="status">{label}</span>
    </Button>
  )
  return (
    <DropdownMenuItem aria-label={label} onSelect={event=>{event.preventDefault();action()}} disabled={checking || downloading || installing || (ready && generating)}
      title={ready && generating ? 'Finish the current reply before restarting.' : state.error || (version ? 'Version '+version : 'Check GitHub for a new version')}
      className={ready ? 'text-primary' : ''}>
      <Icon aria-hidden="true" className={'h-3.5 w-3.5 '+(checking || installing ? 'motion-safe:animate-spin' : '')} />
      <span role="status">{label}</span>
    </DropdownMenuItem>
  )
}

// Only prompt once the signed update is ready. Keep dialogs and typing uninterrupted.
function UpdateReady({version, install, later}:{version:string; install:()=>void; later:()=>void}) {
  const [open,setOpen]=useState(false)
  useEffect(()=>{
    if(open)return
    let timer:ReturnType<typeof setTimeout>
    const check=()=>{
      clearTimeout(timer)
      if(document.hidden || document.querySelector('[role="alertdialog"],[role="dialog"],[role="menu"]'))return
      if(document.activeElement?.matches('input,textarea,[contenteditable=true]') && document.activeElement.matches(':focus') &&
         ((document.activeElement as HTMLInputElement).value || document.activeElement.textContent)) return
      setOpen(true)
    }
    const schedule=()=>{clearTimeout(timer);timer=setTimeout(check,350)}
    const observer=new MutationObserver(schedule)
    observer.observe(document.body,{childList:true,subtree:true})
    document.addEventListener('visibilitychange',schedule)
    document.addEventListener('focusin',schedule)
    document.addEventListener('focusout',schedule)
    document.addEventListener('input',schedule)
    schedule()
    return ()=>{
      clearTimeout(timer)
      observer.disconnect()
      document.removeEventListener('visibilitychange',schedule)
      document.removeEventListener('focusin',schedule)
      document.removeEventListener('focusout',schedule)
      document.removeEventListener('input',schedule)
    }
  },[open])
  if(!open)return null
  const beta=version.match(/-beta\.(\d+)$/)
  return <Popup spec={{
    kind:'update',label:'X1 Chat  ·  Software update',
    title:(beta?'Beta '+beta[1]:'Version '+version)+' is ready',
    detail:'Restart now to update X1 Chat. Your chats and downloaded models stay on this PC.',
    note:'Choose Later to keep working. The update will install when you quit X1 Chat.',
    buttons:['Later','Update']
  }} finish={index=>index===1?install():later()}/>
}

export function UpdateBanner() {
  const {state, generating, ready, action} = useUpdater()
  const [modelMessage,notice]=useState('')
  useEffect(()=>window.x1Updater?.engineStatus?.(notice),[])
  useEffect(()=>{
    if(!modelMessage)return
    const timer=setTimeout(()=>notice(''),8000)
    return ()=>clearTimeout(timer)
  },[modelMessage])
  const speed=state.bytesPerSecond || 0
  const seconds=speed>0 ? Math.ceil(((state.total||0)-(state.received||0))/speed) : 0
  const [hidden, setHidden] = useState('')
  const { status, version, progress, total } = state
  const id = version + '/' + status
  useEffect(() => { if (status === 'checking') setHidden('') }, [status])
  if (status === 'idle' || status === 'checking' || status === 'current' || hidden === id) return modelMessage ?
    <aside role="status" className="fixed top-16 right-4 z-40 max-w-xs rounded-xl border bg-card px-4 py-3 text-sm shadow-lg">{modelMessage}</aside>:null
  if (ready) return !version || generating ? null : <UpdateReady key={version} version={version} install={action} later={()=>setHidden(id)}/>
  const Icon = status === 'downloading' ? ArrowDownToLine : RefreshCw
  return (
    <aside aria-label="Software update" className="fixed right-4 top-20 z-40 w-[min(340px,calc(100vw-2rem))] rounded-2xl border bg-card p-4 text-card-foreground shadow-xl">
      <div className="flex items-center gap-2">
        <Icon className="h-4 w-4 text-primary" />
        <strong className="flex-1 text-sm" role="status">
          {status==='paused'?'Download paused':status === 'error' ? 'Update paused' : status === 'installing' ? 'Restarting X1 Chat…' : 'Updating in the background'}
        </strong>
        {status !== 'installing' && <Button variant="ghost" size="icon-sm" onClick={() => setHidden(id)} aria-label="Dismiss update"><X /></Button>}
      </div>
      {status === 'downloading' && <>
        <div className="mt-2 flex justify-between text-xs text-muted-foreground">
          <span>{state.kind} · v{version} · {((total || 0) / 1048576).toFixed(1)} MiB</span><span>{progress}%</span>
        </div>
        {Number(progress)<100 ? <div className="mt-2 flex items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground">{speed>0 && seconds>0 ?
            (speed>=1048576?(speed/1048576).toFixed(1)+' MiB/s':Math.max(1,Math.round(speed/1024))+' KiB/s')
            +' · About '+(seconds>=60?Math.ceil(seconds/60)+' min':seconds+' s')+' left' : 'Estimating time…'}</span>
          <Button size="sm" variant="outline" onClick={()=>void window.x1Updater?.pause()}>Pause</Button>
        </div> : <p className="mt-2 text-xs text-muted-foreground">Verifying and preparing the update…</p>}
        <progress aria-label="Download progress" className="mt-2 h-1 w-full" value={progress} max={100} />
      </>}
      {status === 'error' && <p className="mt-2 text-xs text-muted-foreground">{state.error}</p>}
      {status==='paused'&&<Button size="sm" onClick={action}>Resume download</Button>}
      {status === 'error' && <div className="mt-3 flex gap-2">
        <Button size="sm" onClick={action}>Retry</Button>
        <Button variant="ghost" size="sm" onClick={() => setHidden(id)}>Later</Button>
      </div>}
    </aside>
  )
}
