'use client'
import { useEffect, useState } from 'react'
import { useStore, DEFAULTS } from '@/store'
import type { Settings, ModelInfo } from '@/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Kbd } from '@/components/ui/kbd'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'

/* ── Settings dialog ── */
export function SettingsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { settings, setSettings } = useStore()
  const [form, setForm] = useState<Settings>(settings)

  useEffect(() => { if (open) setForm(settings) }, [open, settings])

  const valid = Number.isInteger(form.ctx) && form.ctx >= 512 && form.ctx <= 8192 &&
    Number.isInteger(form.predict) && form.predict >= -1 && form.predict <= 8192 &&
    form.temp >= 0 && form.temp <= 2 && form.system.length <= 100000

  function bind(key: keyof Settings, numeric = false) {
    return {
      value: String(form[key]),
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        setForm(f => ({ ...f, [key]: numeric ? Number(e.target.value) : e.target.value }))
      },
    }
  }

  return (
    <Dialog open={open} onOpenChange={o => { if (!o) onClose() }}>
      <DialogContent className="max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Settings</DialogTitle>
          <DialogDescription>
            Changes apply from your next message. Set max output tokens to −1 for no limit.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="set-system">System prompt</Label>
            <Textarea
              id="set-system"
              rows={3}
              placeholder="You are a helpful assistant."
              className="min-h-[60px] resize-y"
              {...bind('system')}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="set-ctx">Context window (tokens)</Label>
              <Input id="set-ctx" type="number" min={512} max={8192} {...bind('ctx', true)} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="set-predict">Max output tokens</Label>
              <Input id="set-predict" type="number" min={-1} max={8192} {...bind('predict', true)} />
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="set-temp">Temperature</Label>
            <Input id="set-temp" type="number" min={0} max={2} step={0.05} {...bind('temp', true)} />
          </div>

          <div className="overflow-hidden rounded-xl border border-border/70 bg-card/50">
            <div className="flex items-center justify-between gap-4 px-3.5 py-2.5">
              <div className="space-y-0.5">
                <Label htmlFor="set-perf" className="text-[13px] font-medium text-foreground">
                  Show performance stats
                </Label>
                <p className="text-xs text-muted-foreground">Show tokens per second while generating.</p>
              </div>
              <Switch
                id="set-perf"
                checked={form.showPerf}
                onCheckedChange={v => setForm(f => ({ ...f, showPerf: v }))}
              />
            </div>
            <Separator />
            <div className="flex items-center justify-between gap-4 px-3.5 py-2.5">
              <div className="space-y-0.5">
                <Label htmlFor="set-title" className="text-[13px] font-medium text-foreground">
                  Auto-generate chat titles
                </Label>
                <p className="text-xs text-muted-foreground">Name new chats from the first message.</p>
              </div>
              <Switch
                id="set-title"
                checked={form.autoTitle}
                onCheckedChange={v => setForm(f => ({ ...f, autoTitle: v }))}
              />
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2 border-t border-border/60 pt-3 sm:justify-between">
          <Button type="button" variant="ghost" onClick={() => setForm({ ...DEFAULTS })}>
            Reset defaults
          </Button>
          {!valid && <span role="alert" className="text-xs text-destructive">Check the context, token and temperature limits.</span>}
          <Button type="button" disabled={!valid} onClick={() => { setSettings(form); onClose() }}>
            Save settings
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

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
