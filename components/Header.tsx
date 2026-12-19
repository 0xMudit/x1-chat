'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Activity, Braces, Cpu, Download, FileText, Keyboard, Menu, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { Yuri } from '@/components/Yuri'
import { useStore } from '@/store'
import type { LocalModel } from '@/types'
import { shortModelName } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

interface Props {
  sidebarOpen: boolean
  collapsed: boolean
  onDesktopToggle: () => void
  onMenuToggle: () => void
  onShortcuts: () => void
  onModelInfo: () => void
  exportOpen: boolean
  onExportOpenChange: (open: boolean) => void
  onExportMd: () => void
  onExportJson: () => void
}

export function Header({
  sidebarOpen, collapsed, onDesktopToggle, onMenuToggle, onShortcuts, onModelInfo,
  exportOpen, onExportOpenChange, onExportMd, onExportJson,
}: Props) {
  const { chats, activeId, settings, online, setOnline, selectedModel, setSelectedModel, generating } = useStore()
  const title = chats.find(c => c.id === activeId)?.title || 'New chat'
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
        .map((m: LocalModel) => m.name || m.model || '')
        .filter(Boolean)
      if (!list.length) throw new Error('Restart X1 Chat to reload the built-in model.')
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
    <header className="flex h-16 shrink-0 items-center gap-1 border-b border-border/60 bg-background/75 px-2 backdrop-blur-xl sm:px-6">
      {/* Mobile menu toggle */}
      <Button
        variant="ghost"
        size="icon"
        onClick={onMenuToggle}
        className="md:hidden"
        aria-controls="chat-sidebar"
        aria-expanded={sidebarOpen}
        aria-label="Toggle sidebar"
      >
        <Menu className="h-4 w-4" />
      </Button>

      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="hidden md:inline-flex"
            aria-controls="chat-sidebar"
            aria-expanded={!collapsed}
            aria-keyshortcuts="Control+B"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={onDesktopToggle}
          >
            {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
          </Button>
        </TooltipTrigger>
        <TooltipContent>{collapsed ? 'Expand' : 'Collapse'} sidebar (Ctrl+B)</TooltipContent>
      </Tooltip>

      <h2 className="min-w-0 flex-1 truncate px-2 text-sm font-medium">{title}</h2>
      {online ? (
        <button className="engine-link" type="button" onClick={onModelInfo} aria-label="Model info" title="Model details">
          <Cpu size={15} />{shortModelName(selectedModel)}
          <span className="h-1.5 w-1.5 rounded-full bg-success" />
        </button>
      ) : (
        <button className="engine-link" type="button" onClick={() => loadModels(true)}>
          {status}{status === 'Not connected' && ' · Retry'}
        </button>
      )}

      {/* Perf overlay */}
      {settings.showPerf && perf && generating && (
        <Badge variant="default" className="h-7 shrink-0 gap-1.5 px-2.5 text-[11px] tabular-nums">
          <Activity className="h-3 w-3 animate-pulse" />
          {perf.tps.toFixed(1)} t/s
          <span className="opacity-70">·</span>
          {perf.evalCount} tok
        </Badge>
      )}

      <Separator orientation="vertical" className="mx-1 hidden h-5 sm:block" />

      <Yuri />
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
