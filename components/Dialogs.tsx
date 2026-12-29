'use client'
import { useEffect, useState } from 'react'
import type { ModelInfo } from '@/types'
import { Kbd } from '@/components/ui/kbd'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'

/* ── Model info dialog ── */
export function ModelInfoDialog({ open, onClose, modelName }: { open: boolean; onClose: () => void; modelName: string }) {
  const [info, setInfo] = useState<ModelInfo | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open || !modelName) return
    setLoading(true); setError(''); setInfo(null)
    fetch('/api/modelinfo?name=' + encodeURIComponent(modelName))
      .then(r => r.json().then(j => ({ ok: r.ok, j })))
      .then(({ ok, j }) => { if (!ok) throw new Error(j.error); setInfo(j) })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }, [open, modelName])

  const rows = info ? [
    ['Name',         modelName],
    ['Family',       info.details?.family],
    ['Parameters',   info.details?.parameter_size],
    ['Quantization', info.details?.quantization_level],
    ['Format',       info.details?.format],
    ['Modified',     info.modified_at ? new Date(info.modified_at).toLocaleString() : null],
  ].filter(([, v]) => v) : []

  return (
    <Dialog open={open} onOpenChange={o => { if (!o) onClose() }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Model info</DialogTitle>
        </DialogHeader>

        {loading && <p className="text-[13px] text-muted-foreground">Loading…</p>}
        {error && (
          <p className="rounded-xl border border-destructive/25 bg-destructive/10 px-3 py-2 text-[13px] text-destructive">
            Error: {error}
          </p>
        )}
        {info && (
          <div className="space-y-4">
            <div className="overflow-hidden rounded-xl border border-border/70 bg-card/50">
              <table className="w-full border-collapse text-[13px]">
                <tbody>
                  {rows.map(([k, v]) => (
                    <tr key={k as string} className="border-b border-border/60 last:border-b-0">
                      <td className="w-[40%] whitespace-nowrap px-3.5 py-2.5 text-xs font-medium text-muted-foreground">
                        {k}
                      </td>
                      <td className="break-all px-3.5 py-2.5 text-[13px] text-foreground">{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {info.modelfile && (
              <div>
                <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  Modelfile (truncated)
                </div>
                <pre className="max-h-[200px] overflow-auto whitespace-pre rounded-xl border border-border/70 bg-secondary/50 p-3 font-mono text-xs leading-relaxed text-muted-foreground">
                  {info.modelfile.slice(0, 2000)}
                </pre>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

/* ── Shortcuts dialog ── */
export function ShortcutsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const shortcuts = [
    ['Enter', 'Send message'],
    ['Shift + Enter', 'New line'],
    ['↑ / ↓', 'Browse prompts in this chat from an empty box or the start of a draft'],
    ['Ctrl + K', 'Commands, library and Canvas'],
    ['Ctrl + /', 'This panel'],
    ['Ctrl + N', 'New chat'],
    ...(typeof window !== 'undefined' && window.yuri ? [['Ctrl + Shift + Y', 'Talk to Yuri']] : []),
    ['Ctrl + B', 'Toggle sidebar'],
    ['Ctrl + F', 'Search chats'],
    ['Ctrl + E', 'Export chat'],
    ['Ctrl + ,', 'Settings'],
    ['Escape', 'Close / stop generation'],
    ['Ctrl + ↑ / ↓', 'Switch chat'],
  ]

  return (
    <Dialog open={open} onOpenChange={o => { if (!o) onClose() }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
        </DialogHeader>
        <div className="overflow-hidden rounded-xl border border-border/70 bg-card/50">
          {shortcuts.map(([k, v]) => (
            <div
              key={k}
              className="flex items-center justify-between gap-4 border-b border-border/60 px-3.5 py-2.5 last:border-b-0"
            >
              <span className="text-[13px] text-foreground">{v}</span>
              <Kbd>{k}</Kbd>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
