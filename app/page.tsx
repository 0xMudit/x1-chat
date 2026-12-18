'use client'
import { useEffect, useState, useRef } from 'react'
import { AlertTriangle } from 'lucide-react'
import { useStore } from '@/store'
import { useGenerate } from '@/hooks/useGenerate'
import { Sidebar } from '@/components/Sidebar'
import { Header } from '@/components/Header'
import { MessageList } from '@/components/MessageList'
import { Composer } from '@/components/Composer'
import { SettingsDialog, ModelInfoDialog, ShortcutsDialog } from '@/components/Dialogs'
import { UpdateBanner } from '@/components/UpdateBanner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { downloadText, cn } from '@/lib/utils'

export default function Home() {
  const { hydrate, chats, activeId, selectedModel, generating, setActiveId } = useStore()
  const { send, stop, regenerate } = useGenerate()

  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [showSettings, setShowSettings]   = useState(false)
  const [showShortcuts, setShowShortcuts] = useState(false)
  const [showModelInfo, setShowModelInfo] = useState(false)
  const [showExport, setShowExport]       = useState(false)
  const [errorMsg, setErrorMsg]           = useState('')
  const importRef = useRef<HTMLInputElement>(null)

  // Hydrate store from localStorage then signal Header to load models
  useEffect(() => {
    hydrate()
    window.dispatchEvent(new Event('qq-hydrated'))
  }, [hydrate])

  // Global keyboard shortcuts
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const inInput = ['INPUT', 'TEXTAREA', 'SELECT'].includes(
        (document.activeElement as HTMLElement)?.tagName ?? ''
      )
      if (e.ctrlKey && e.key === '/') {
        e.preventDefault(); setShowShortcuts(true)
      } else if (e.ctrlKey && e.key === 'n') {
        e.preventDefault(); if (!generating) setActiveId(null)
      } else if (e.ctrlKey && e.key === 'f') {
        e.preventDefault()
        setSidebarOpen(true)
        setTimeout(() => document.querySelector<HTMLInputElement>('input[type=search]')?.focus(), 100)
      } else if (e.ctrlKey && e.key === 'e') {
        e.preventDefault(); setShowExport(v => !v)
      } else if (e.ctrlKey && e.key === ',') {
        e.preventDefault(); setShowSettings(true)
      } else if (e.key === 'Escape') {
        if (generating) stop()
      } else if (e.ctrlKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown') && !inInput) {
        e.preventDefault()
        const idx  = chats.findIndex(c => c.id === activeId)
        const next = e.key === 'ArrowUp'
          ? Math.max(0, idx - 1)
          : Math.min(chats.length - 1, idx + 1)
        if (chats[next]) setActiveId(chats[next].id)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [chats, activeId, generating, setActiveId, stop])

  // ── Export helpers ──
  function exportMd() {
    const chat = chats.find(c => c.id === activeId)
    if (!chat) { setErrorMsg('Start a chat before exporting.'); return }
    const lines = [`# ${chat.title}\n`]
    chat.messages.forEach(m => {
      lines.push(`## ${m.role === 'user' ? 'You' : 'X1 Chat'}\n`)
      if (m.images?.length) lines.push(`*[${m.images.length} image(s) attached]*\n`)
      lines.push(m.content + '\n')
    })
    downloadText(lines.join('\n'), 'x1chat-' + chat.id.slice(0, 8) + '.md', 'text/markdown;charset=utf-8')
    setShowExport(false)
  }

  function exportJson() {
    const chat = chats.find(c => c.id === activeId)
    if (!chat) { setErrorMsg('Start a chat before exporting.'); return }
    downloadText(
      JSON.stringify({ exported: new Date().toISOString(), chat }, null, 2),
      'x1chat-' + chat.id.slice(0, 8) + '.json',
      'application/json;charset=utf-8'
    )
    setShowExport(false)
  }

  function importJson(file: File) {
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result as string)
        const chat = data.chat || data
        if (!chat.id || !Array.isArray(chat.messages)) throw new Error('Invalid X1 Chat JSON')
        const st = useStore.getState()
        if (!st.chats.find(c => c.id === chat.id)) {
          st.addChat({ ...chat, pinned: chat.pinned || false })
        }
        st.setActiveId(chat.id)
        setErrorMsg('Chat imported: ' + (chat.title || chat.id))
        setTimeout(() => setErrorMsg(''), 3000)
      } catch (err) {
        setErrorMsg('Import failed: ' + (err as Error).message)
      }
    }
    reader.readAsText(file)
  }

  return (
    <TooltipProvider delayDuration={350}>
      <div className="flex h-screen overflow-hidden bg-background">
        {/* Mobile sidebar overlay */}
        <div
          onClick={() => setSidebarOpen(false)}
          className={cn(
            'fixed inset-0 z-40 bg-black/50 backdrop-blur-sm transition-opacity duration-300 md:hidden',
            sidebarOpen ? 'opacity-100' : 'pointer-events-none opacity-0'
          )}
          aria-hidden
        />

        <Sidebar
          open={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          onSettings={() => setShowSettings(true)}
          onImport={() => importRef.current?.click()}
        />

        {/* Main panel */}
        <main className="relative isolate flex min-w-0 flex-1 flex-col overflow-hidden">
          <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
            <div className="absolute -top-32 left-1/2 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-primary/[0.07] blur-[120px]" />
            <div className="absolute bottom-0 right-0 h-[300px] w-[460px] rounded-full bg-sky-400/[0.05] blur-[120px]" />
          </div>
          <Header
            onMenuToggle={() => setSidebarOpen(v => !v)}
            onShortcuts={() => setShowShortcuts(true)}
            onModelInfo={() => setShowModelInfo(true)}
            exportOpen={showExport}
            onExportOpenChange={setShowExport}
            onExportMd={exportMd}
            onExportJson={exportJson}
          />

          <MessageList onRegenerate={regenerate} />

          {errorMsg && (
            <div className="mx-4 mb-2 flex items-center gap-2 rounded-xl border border-destructive/25 bg-destructive/10 px-3.5 py-2 text-xs text-destructive sm:mx-6">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              {errorMsg}
            </div>
          )}

          <Composer onSubmit={send} onStop={stop} />
        </main>

        {/* Dialogs */}
        <SettingsDialog open={showSettings} onClose={() => setShowSettings(false)} />
        <ModelInfoDialog open={showModelInfo} onClose={() => setShowModelInfo(false)} modelName={selectedModel} />
        <ShortcutsDialog open={showShortcuts} onClose={() => setShowShortcuts(false)} />

        <UpdateBanner />

        {/* Hidden import input */}
        <input
          ref={importRef}
          type="file"
          accept=".json"
          hidden
          onChange={e => {
            const f = e.target.files?.[0]
            if (f) importJson(f)
            e.target.value = ''
          }}
        />
      </div>
    </TooltipProvider>
  )
}
