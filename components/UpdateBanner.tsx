'use client'
import { useEffect, useState } from 'react'
import { AlertTriangle, CheckCircle2, Download, Loader2, RefreshCw, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { UpdaterState } from '@/types/updater'

function formatBytes(bytes?: number) {
  if (!bytes || bytes <= 0) return ''
  const mb = bytes / (1024 * 1024)
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`
  return `${mb.toFixed(mb >= 100 ? 0 : 1)} MB`
}

export function UpdateBanner() {
  const [state, setState] = useState<UpdaterState | null>(null)
  const [dismissed, setDismissed] = useState(false)
  const [starting, setStarting] = useState(false)

  useEffect(() => {
    const api = typeof window !== 'undefined' ? window.x1Updater : undefined
    if (!api) return

    let alive = true
    const apply = (next: UpdaterState | null) => {
      if (!alive || !next) return
      setState(next)
      if (next.status === 'available') setDismissed(false)
    }

    api.getState().then(apply).catch(() => {})
    const unsubscribe = api.onStatus(apply)
    return () => {
      alive = false
      unsubscribe?.()
    }
  }, [])

  if (!state || state.status === 'idle' || !state.status) return null
  if (dismissed && state.status !== 'downloading' && state.status !== 'installing') return null

  async function startUpdate() {
    const api = window.x1Updater
    if (!api || starting) return
    setStarting(true)
    try {
      const next = await api.update()
      if (next && next.status !== 'idle') setState(next)
    } catch {}
    setStarting(false)
  }

  const progress = Math.max(0, Math.min(100, Math.round(state.progress ?? 0)))
  const showDismiss =
    state.status === 'available' || state.status === 'error'

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 right-4 z-[70] w-[min(360px,calc(100vw-2rem))] animate-fade-in rounded-2xl border border-border/70 bg-card/95 p-4 text-card-foreground shadow-2xl shadow-black/40 backdrop-blur-xl"
    >
      <div className="flex items-start gap-3">
        <div
          className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset ${
            state.status === 'error'
              ? 'bg-destructive/15 text-destructive ring-destructive/25'
              : state.status === 'installing' || state.status === 'downloaded'
                ? 'bg-emerald-500/15 text-emerald-400 ring-emerald-500/25'
                : 'bg-primary/15 text-primary ring-primary/25'
          }`}
        >
          {state.status === 'error' ? (
            <AlertTriangle className="h-4 w-4" />
          ) : state.status === 'downloading' ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : state.status === 'downloaded' || state.status === 'installing' ? (
            <CheckCircle2 className="h-4 w-4" />
          ) : (
            <Download className="h-4 w-4" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[13px] font-semibold tracking-tight">
              {state.status === 'available' && 'Update available'}
              {state.status === 'downloading' && 'Updating X1 Chat…'}
              {state.status === 'downloaded' && 'Update ready'}
              {state.status === 'installing' && 'Installing update…'}
              {state.status === 'error' && 'Update failed'}
            </h2>
            {showDismiss && (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Dismiss update"
                onClick={() => setDismissed(true)}
                className="-mr-1 -mt-1 h-7 w-7 text-muted-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>

          {state.status === 'available' && (
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              {state.version ? `Version ${state.version}` : 'A new version'} is available
              {state.currentVersion ? ` (you have ${state.currentVersion})` : ''}.
              {state.size ? ` Download size: ${formatBytes(state.size)}.` : ''}
            </p>
          )}

          {state.status === 'downloading' && (
            <>
              <p className="mt-0.5 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>
                  {state.version ? `Downloading v${state.version}` : 'Downloading update'}
                  {state.received ? ` · ${formatBytes(state.received)}${state.total ? ` / ${formatBytes(state.total)}` : ''}` : ''}
                </span>
                <span className="font-semibold tabular-nums text-foreground">{progress}%</span>
              </p>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                <div
                  className="h-full rounded-full bg-primary transition-[width] duration-200 ease-out"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="mt-2 text-[11px] text-muted-foreground">
                You can keep chatting — the app will restart when the update is ready.
              </p>
            </>
          )}

          {state.status === 'downloaded' && (
            <p className="mt-0.5 text-xs text-muted-foreground">
              Download complete. Starting the installer…
            </p>
          )}

          {state.status === 'installing' && (
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              {state.message || 'X1 Chat will restart to finish updating.'}
            </p>
          )}

          {state.status === 'error' && (
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              {state.error || 'Something went wrong while updating.'}
            </p>
          )}

          {state.status === 'available' && (
            <div className="mt-3 flex items-center gap-2">
              <Button size="sm" onClick={startUpdate} disabled={starting}>
                {starting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                Update now
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setDismissed(true)}>
                Later
              </Button>
            </div>
          )}

          {state.status === 'error' && (
            <div className="mt-3 flex items-center gap-2">
              <Button size="sm" onClick={startUpdate} disabled={starting}>
                <RefreshCw className="h-3.5 w-3.5" />
                Try again
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
