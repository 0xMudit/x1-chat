'use client'
import { useEffect, useState, useRef } from 'react'
import { useStore } from '@/store'
import { useGenerate } from '@/hooks/useGenerate'
import { Sidebar } from '@/components/Sidebar'
import { Header } from '@/components/Header'
import { MessageList } from '@/components/MessageList'
import { Composer } from '@/components/Composer'
import { SettingsDialog, ModelInfoDialog, ShortcutsDialog, ExportMenu } from '@/components/Dialogs'
import { downloadText } from '@/lib/utils'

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
  }, [])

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
  }, [chats, activeId, generating])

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
    <>
      {/* Responsive overrides */}
      <style>{`
        @media (max-width: 660px) {
          .qq-sidebar {
            position: fixed !important;
            inset: 0 auto 0 0 !important;
            z-index: 200 !important;
            transform: translateX(-100%) !important;
            transition: transform .25s cubic-bezier(.16,1,.3,1) !important;
            box-shadow: var(--shadow-xl) !important;
          }
          .qq-sidebar.open { transform: translateX(0) !important; }
          .qq-overlay { display: block !important; }
          .mobile-only { display: grid !important; }
        }
        @media (min-width: 661px) {
          .mobile-only { display: none !important; }
          .qq-overlay  { display: none !important; }
        }
        @media (max-width: 900px) { .suggestions { grid-template-columns: repeat(2,1fr) !important; } }
        @media (max-width: 660px) { .suggestions { grid-template-columns: 1fr !important; } }
      `}</style>

      {/* Mobile sidebar overlay */}
      <div
        className="qq-overlay"
        onClick={() => setSidebarOpen(false)}
        style={{
          display: 'none', position: 'fixed', inset: 0, zIndex: 199,
          background: 'rgba(0,0,0,.55)', backdropFilter: 'blur(2px)',
        }}
      />

      {/* Shell */}
      <div style={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>

        {/* Sidebar */}
        <div className={`qq-sidebar${sidebarOpen ? ' open' : ''}`}>
          <Sidebar
            open={sidebarOpen}
            onClose={() => setSidebarOpen(false)}
            onSettings={() => setShowSettings(true)}
            onImport={() => importRef.current?.click()}
          />
        </div>

        {/* Main panel */}
        <main style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, overflow: 'hidden' }}>
          <Header
            onMenuToggle={() => setSidebarOpen(v => !v)}
            onShortcuts={() => setShowShortcuts(true)}
            onExport={() => setShowExport(v => !v)}
            onModelInfo={() => setShowModelInfo(true)}
          />

          <MessageList onRegenerate={regenerate} />

          {errorMsg && (
            <div style={{
              margin: '0 20px 8px',
              fontSize: '12.5px', color: 'var(--danger)',
              background: 'var(--danger-lo)',
              border: '1px solid rgba(248,113,113,.25)',
              borderRadius: 'var(--r-md)', padding: '7px 12px',
            }}>
              {errorMsg}
            </div>
          )}

          <Composer onSubmit={send} onStop={stop} />
        </main>
      </div>

      {/* Dialogs */}
      <SettingsDialog  open={showSettings}  onClose={() => setShowSettings(false)} />
      <ModelInfoDialog open={showModelInfo} onClose={() => setShowModelInfo(false)} modelName={selectedModel} />
      <ShortcutsDialog open={showShortcuts} onClose={() => setShowShortcuts(false)} />
      {showExport && (
        <ExportMenu onMd={exportMd} onJson={exportJson} onClose={() => setShowExport(false)} />
      )}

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
    </>
  )
}
