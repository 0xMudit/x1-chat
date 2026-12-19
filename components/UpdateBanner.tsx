'use client'
import { useEffect, useState } from 'react'
import { ArrowDownToLine, CircleCheck, RefreshCw, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useStore } from '@/store'
import type { UpdaterState } from '@/types/updater'

export function UpdateBanner() {
  const [state, setState] = useState<UpdaterState>({ status: 'idle' })
  const [hidden, setHidden] = useState('')
  const generating = useStore(s => s.generating)
  useEffect(() => {
    const api = window.x1Updater
    if (!api) return
    let live = true
    const off = api.onStatus(setState)
    api.getState().then(s => { if (live && s) setState(s) }).catch(() => {})
    return () => { live = false; off() }
  }, [])
  const { status, version, progress, total } = state
  const id = version + '/' + status
  if (status === 'idle' || hidden === id) return null
  const ready = status === 'downloaded'
  const Icon = ready ? CircleCheck : status === 'downloading' ? ArrowDownToLine : RefreshCw
  return (
    <aside aria-label="Software update" className="fixed right-4 top-20 z-40 w-[min(340px,calc(100vw-2rem))] rounded-2xl border bg-card p-4 text-card-foreground shadow-xl">
      <div className="flex items-center gap-2">
        <Icon className="h-4 w-4 text-primary" />
        <strong className="flex-1 text-sm" role="status">
          {ready ? 'Update ready' : status === 'error' ? 'Update paused' : status === 'installing' ? 'Restarting X1 Chat…' : 'Updating in the background'}
        </strong>
        {status !== 'installing' && <Button variant="ghost" size="icon-sm" onClick={() => setHidden(id)} aria-label="Dismiss update"><X /></Button>}
      </div>
      {status === 'downloading' && <>
        <div className="mt-2 flex justify-between text-xs text-muted-foreground">
          <span>v{version} · {((total || 0) / 1048576).toFixed(1)} MiB</span><span>{progress}%</span>
        </div>
        <progress aria-label="Download progress" className="mt-2 h-1 w-full" value={progress} max={100} />
      </>}
      {ready && <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
        Version {version} will install when you quit. Your model and chats stay on this PC.
        {generating && ' Finish the current reply before restarting.'}
      </p>}
      {status === 'error' && <p className="mt-2 text-xs text-muted-foreground">{state.error}</p>}
      {(ready || status === 'error') && <div className="mt-3 flex gap-2">
        <Button size="sm" disabled={ready && generating} onClick={() => window.x1Updater?.update()}>{ready ? 'Restart to update' : 'Retry'}</Button>
        <Button variant="ghost" size="sm" onClick={() => setHidden(id)}>Later</Button>
      </div>}
    </aside>
  )
}
