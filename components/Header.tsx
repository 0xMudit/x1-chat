'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Activity, Braces, Cpu, Download, FileText, Info, Keyboard, Menu } from 'lucide-react'
import { useStore } from '@/store'
import type { OllamaModel } from '@/types'
import { cn, shortModelName } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Select, SelectContent, SelectItem, SelectTrigger } from '@/components/ui/select'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

interface Props {
  onMenuToggle: () => void
  onShortcuts: () => void
  onModelInfo: () => void
  exportOpen: boolean
  onExportOpenChange: (open: boolean) => void
  onExportMd: () => void
  onExportJson: () => void
}

export function Header({
  onMenuToggle, onShortcuts, onModelInfo,
  exportOpen, onExportOpenChange, onExportMd, onExportJson,
}: Props) {
  const { online, setOnline, selectedModel, setSelectedModel, generating } = useStore()
  const [models, setModels] = useState<string[]>([])
  const [status, setStatus] = useState('Connecting…')
  const [perf, setPerf] = useState<{ tps: number; evalCount: number } | null>(null)
  const loadedRef = useRef(false)

  function preloadModel(name: string) {
    if (!name) return
    // Load the model into RAM/VRAM at startup and keep it warm.
    fetch('/api/preload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: name }),
    }).catch(() => {})
  }

  const loadModels = useCallback(async (refresh = false) => {
    try {
      const r = await fetch(refresh ? '/api/models?refresh=1' : '/api/models')
      const data = await r.json()
      if (!r.ok) throw new Error(data.error)
      const list: string[] = (data.models || [])
        .map((m: OllamaModel) => m.name || m.model || '')
        .filter(Boolean)
      if (!list.length) throw new Error('No local models found. Pull a model in Ollama first.')
      setModels(list)
      // Prefer previously saved model, otherwise first in list
      const saved = useStore.getState().selectedModel
      const sel = list.includes(saved) ? saved : list[0]
      setSelectedModel(sel)
      preloadModel(sel)
      setOnline(true)
      setStatus('Connected')
    } catch (e: unknown) {
      setOnline(false)
      setStatus('Not connected')
      if (e instanceof Error) console.error(e.message)
    }
  }, [setOnline, setSelectedModel])

  useEffect(() => {
    function onPerf(e: Event) {
      setPerf((e as CustomEvent<{ tps: number; evalCount: number } | null>).detail)
    }
    window.addEventListener('qq-perf', onPerf)
    return () => window.removeEventListener('qq-perf', onPerf)
  }, [])

  // Load after hydration signal from page.tsx
  useEffect(() => {
    function onHydrated() {
      if (loadedRef.current) return
      loadedRef.current = true
      loadModels()
    }
    window.addEventListener('qq-hydrated', onHydrated)
    // Also fire immediately in case event already fired
    if (!loadedRef.current) {
      loadedRef.current = true
      loadModels()
    }
    return () => window.removeEventListener('qq-hydrated', onHydrated)
  }, [loadModels])

  return (
    <header className="flex h-14 shrink-0 items-center gap-1 border-b border-border/60 bg-background/75 px-2 backdrop-blur-xl sm:px-4">
      {/* Mobile menu toggle */}
      <Button
        variant="ghost"
        size="icon"
        onClick={onMenuToggle}
        className="md:hidden"
        aria-label="Toggle sidebar"
      >
        <Menu className="h-4 w-4" />
      </Button>

      {/* Model selector */}
      <div className="min-w-0 flex-1">
        <Select
          value={selectedModel}
          onValueChange={m => { setSelectedModel(m); preloadModel(m) }}
          disabled={generating || models.length === 0}
        >
          <SelectTrigger
            className="h-auto w-auto max-w-full gap-2 rounded-xl border-0 bg-transparent px-2 py-1.5 shadow-none hover:bg-accent/70 focus:ring-0 data-[state=open]:bg-accent/70"
            aria-label="Active model"
          >
            <div className="flex min-w-0 items-center gap-2.5 text-left">
              <span className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-primary/10 text-primary ring-1 ring-primary/15 sm:flex">
                <Cpu className="h-4 w-4" />
              </span>
              <div className="flex min-w-0 flex-col items-start">
                <span className="text-[9px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  Active model
                </span>
                <span
                  className="max-w-[46vw] truncate text-[13px] font-medium text-foreground sm:max-w-[320px]"
                  title={selectedModel}
                >
                  {selectedModel ? shortModelName(selectedModel) : 'Loading…'}
                </span>
              </div>
            </div>
          </SelectTrigger>
          <SelectContent position="popper" align="start" className="max-w-[min(440px,90vw)]">
            {models.map(m => (
              <SelectItem key={m} value={m}>{m}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Model info */}
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="icon" onClick={onModelInfo} aria-label="Model info">
            <Info className="h-4 w-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Model info</TooltipContent>
      </Tooltip>

      {/* Connection status */}
      <Badge
        variant="outline"
        className={cn(
          'hidden h-8 gap-1.5 rounded-full bg-card/60 px-3 text-[11px] font-medium sm:inline-flex',
          online ? 'border-border/70 text-muted-foreground' : 'border-destructive/30 text-destructive'
        )}
      >
        <span className="relative flex h-1.5 w-1.5 shrink-0">
          {online && (
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-50" />
          )}
          <span
            className={cn(
              'relative inline-flex h-1.5 w-1.5 rounded-full',
              online ? 'bg-success' : 'bg-destructive'
            )}
          />
        </span>
        {status}
        {!online && (
          <button
            onClick={() => { loadedRef.current = false; loadModels(true) }}
            className="ml-1 font-medium text-primary hover:underline"
          >
            Retry
          </button>
        )}
      </Badge>

      {/* Perf overlay */}
      {perf && generating && (
        <Badge variant="default" className="h-7 shrink-0 gap-1.5 px-2.5 text-[11px] tabular-nums">
          <Activity className="h-3 w-3 animate-pulse" />
          {perf.tps.toFixed(1)} t/s
          <span className="opacity-70">·</span>
          {perf.evalCount} tok
        </Badge>
      )}

      <Separator orientation="vertical" className="mx-1 hidden h-5 sm:block" />

      {/* Shortcuts */}
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="icon" onClick={onShortcuts} aria-label="Keyboard shortcuts">
            <Keyboard className="h-4 w-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Keyboard shortcuts (Ctrl+/)</TooltipContent>
      </Tooltip>

      {/* Export menu */}
      <DropdownMenu open={exportOpen} onOpenChange={onExportOpenChange}>
        <Tooltip>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Export chat">
                <Download className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent>Export chat (Ctrl+E)</TooltipContent>
        </Tooltip>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem onSelect={onExportMd}>
            <FileText />
            Export Markdown
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={onExportJson}>
            <Braces />
            Export JSON
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  )
}
