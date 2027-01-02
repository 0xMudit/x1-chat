'use client'
import {TaskDock} from '@/components/TaskDock'
import {Split} from '@/components/Reading'
import {AppearanceSync,Toast} from '@/components/Refined'
import {useDesk} from '@/lib/workspace'
import {SideDraft} from '@/components/SideDraft'
import {focusAfterRender} from '@/lib/focus'
import {NewYear} from '@/components/NewYear'
import {ChatTabs} from '@/components/ChatTabs'
import { WebProgress } from '@/components/WebProgress'
import {DeskInit} from '@/components/Projects'
import {HomeWorkspace} from '@/components/HomeWorkspace'
import { Welcome } from '@/components/Welcome'
import { useEffect, useState, useRef } from 'react'
import { AlertTriangle } from 'lucide-react'
import { useStore } from '@/store'
import { useGenerate } from '@/hooks/useGenerate'
import { Sidebar } from '@/components/Sidebar'
import { Header } from '@/components/Header'
import { MessageList } from '@/components/MessageList'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { clearStoredActiveChat } from '@/lib/recovery'
import { ChatTools } from '@/components/ChatTools'
import { Composer } from '@/components/Composer'
import dynamic from 'next/dynamic'
import { ModelInfoDialog, ShortcutsDialog } from '@/components/Dialogs'
import { UpdateBanner } from '@/components/UpdateBanner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { downloadText, cn } from '@/lib/utils'

const Studio=dynamic(()=>import('@/components/Studio'),{ssr:false})
const SettingsPage = dynamic(() => import('@/components/SettingsPage').then(m => m.SettingsPage))

function setDesktopCollapsed(collapsed?: boolean) {
  const { settings, setSettings } = useStore.getState()
  const next = collapsed ?? !settings.sidebarCollapsed
  if (next !== !!settings.sidebarCollapsed) setSettings({ ...settings, sidebarCollapsed: next })
}

export default function Home() {
  const collapsed = useStore(s => !!s.settings.sidebarCollapsed)
  const pendingCategory = useStore(s => s.pendingCategory)
  const { hydrate, chats, activeId, selectedModel, setActiveId } = useStore()
  const generating=useStore(s=>!!s.replies[s.activeId||''])
  const home = !chats.find(c=>c.id===activeId)?.messages.length
  const { send, stop, regenerate } = useGenerate()

  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [showSettings, setShowSettings]   = useState(false)
  const [settingsStart, setSettingsStart] = useState<'Appearance'|'Connections'|'Chat'|'Yuri'|'Skills'|'API models'>('Appearance')
  const [showShortcuts, setShowShortcuts] = useState(false)
  const [showModelInfo, setShowModelInfo] = useState(false)
  const [showExport, setShowExport]       = useState(false)
  const [errorMsg, setErrorMsg]           = useState('')
  const importRef = useRef<HTMLInputElement>(null)
  const [loadingHistory,loading]=useState(true)
  const cameFromChat = useRef(false)

  // Hydrate store from localStorage then signal Header to load models
  useEffect(() => {
    void hydrate().then(()=>{performance.mark('x1-history-ready');window.dispatchEvent(new Event('qq-hydrated'))}).finally(()=>loading(false))
  }, [hydrate])

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 768px)')
    const resetDrawer = () => setSidebarOpen(false)
    desktop.addEventListener('change', resetDrawer)
    return () => desktop.removeEventListener('change', resetDrawer)
  }, [])

  // Keep the conversation mounted while the settings page is visible.
  useEffect(() => {
    const sync = () => {
      const open = window.location.hash === '#settings'
      setShowSettings(open)
      setSidebarOpen(false)
      if (!open) focusAfterRender('#promptInput')
    }
    if (window.location.hash === '#settings') sync()
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])

  useEffect(()=>{
    const open=()=>{cameFromChat.current=true; setSettingsStart('Connections'); window.location.hash='settings'}
    const section=(e:Event)=>{cameFromChat.current=true;setSettingsStart(e.type==='x1-yuri'?'Yuri':e.type==='x1-skills'?'Skills':'API models');window.location.hash='settings'}
    const events=['x1-yuri','x1-skills','x1-api']
    events.forEach(name=>window.addEventListener(name,section))
    window.addEventListener('x1-plugins',open)
    return ()=>{window.removeEventListener('x1-plugins',open);events.forEach(name=>window.removeEventListener(name,section))}
  },[])

  function openSettings() {
    setSettingsStart('Appearance')
    cameFromChat.current = true
    window.location.hash = 'settings'
  }

  function closeSettings() {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    if (cameFromChat.current) {
      window.history.back()
      return
    }
    window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
    setShowSettings(false)
    focusAfterRender('#promptInput')
  }

  function goHome() {
    clearStoredActiveChat()
    setActiveId(null)
    setSidebarOpen(false)
    if (window.location.hash === '#settings') {
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
      setShowSettings(false)
    }
    focusAfterRender('#promptInput')
  }

  // Global keyboard shortcuts
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.defaultPrevented || document.querySelector('[role="dialog"],[role="alertdialog"]')) return
      if (showSettings) {
        if (e.key === 'Escape' || (e.ctrlKey && e.key === ',')) {
          e.preventDefault()
          if (!e.repeat) closeSettings()
        }
        return
      }
      const inInput = ['INPUT', 'TEXTAREA', 'SELECT'].includes(
        (document.activeElement as HTMLElement)?.tagName ?? ''
      )
      if (e.ctrlKey && e.key.toLowerCase() === 'k') {
        e.preventDefault(); window.dispatchEvent(new Event('x1-commands'))
      } else if (e.ctrlKey && e.key === '/') {
        e.preventDefault(); setShowShortcuts(true)
      } else if (e.ctrlKey && e.key === 'n') {
        e.preventDefault()
        setActiveId(null)
        setSidebarOpen(false)
        focusAfterRender('#promptInput')
      } else if (e.ctrlKey && e.key === 'b' && !document.querySelector('[role="dialog"], [role="alertdialog"]')) {
        e.preventDefault()
        if (e.repeat) return
        if (window.matchMedia('(min-width: 768px)').matches) setDesktopCollapsed()
        else setSidebarOpen(v => !v)
      } else if (e.ctrlKey && !e.shiftKey && e.key === 'f') {
        e.preventDefault()
        if (window.matchMedia('(min-width: 768px)').matches) setDesktopCollapsed(false)
        else setSidebarOpen(true)
        focusAfterRender('#chat-sidebar input[type=search]')
      } else if (e.ctrlKey && e.key === 'e' && !home) {
        e.preventDefault(); setShowExport(v => !v)
      } else if (e.ctrlKey && e.key === ',') {
        e.preventDefault(); if (!e.repeat) openSettings()
      } else if (e.key === 'Escape') {
        if (sidebarOpen) setSidebarOpen(false)
        else if (generating && !e.defaultPrevented && !document.querySelector('[role="dialog"], [role="menu"]')) stop()
      } else if (e.ctrlKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown') && !inInput) {
        e.preventDefault()
        const visible=chats.filter(c=>!useDesk.getState().shelves[c.id])
        const idx  = visible.findIndex(c => c.id === activeId)
        const next = e.key === 'ArrowUp'
          ? Math.max(0, idx - 1)
          : Math.min(visible.length - 1, idx + 1)
        if (visible[next]) setActiveId(visible[next].id)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [showSettings, sidebarOpen, chats, activeId, generating, setActiveId, stop, home])

  // ── Export helpers ──
  function exportMd() {
    const chat = chats.find(c => c.id === activeId)
    if (!chat) { setErrorMsg('Start a chat before exporting.'); return }
    const lines = [`# ${chat.title}\n`]
    chat.messages.forEach(m => {
      lines.push(`## ${m.role === 'user' ? 'You' : 'X1 Chat'}\n`)
      m.images?.forEach((image,i)=>lines.push('![Image '+(i+1)+']('+image+')\n'))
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
    reader.onload = async () => {
      try {
        const data = JSON.parse(reader.result as string)
        const chat = data.chat || data
        if (!chat.id || !Array.isArray(chat.messages)) throw new Error('Invalid X1 Chat JSON')
        const res = await fetch('/api/chats', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: chat.title, pinned: chat.pinned, messages: chat.messages }),
        })
        const saved = await res.json()
        if (!res.ok) throw new Error(saved.error || 'Cannot import chat')
        useStore.setState(st => ({ chats: [saved, ...st.chats], activeId: saved.id }))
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
      <TaskDock/><AppearanceSync/><Toast/><ChatTools/>
      {showSettings && <SettingsPage onBack={closeSettings} start={settingsStart} />}
      <div className={cn('h-screen overflow-hidden bg-background', showSettings ? 'hidden' : 'flex')}>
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
          collapsed={collapsed}
          open={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          onDesktopToggle={() => setDesktopCollapsed()}
          onSettings={openSettings}
          onImport={() => importRef.current?.click()}
        />

        {/* Main panel */}
        <main className="relative isolate flex min-w-0 flex-1 flex-col overflow-hidden">
          <Header
            home={home}
            sidebarOpen={sidebarOpen}
            collapsed={collapsed}
            onDesktopToggle={() => setDesktopCollapsed()}
            onMenuToggle={() => setSidebarOpen(v => !v)}
            onShortcuts={() => setShowShortcuts(true)}
            onModelInfo={() => setShowModelInfo(true)}
            exportOpen={showExport}
            onExportOpenChange={setShowExport}
            onExportMd={exportMd}
            onExportJson={exportJson}
          />

          <NewYear/>
          <ChatTabs/>
          <WebProgress/>
          <div id="chat-search-slot" />
          {!home && (
            <ErrorBoundary conversationId={activeId} resetKey={activeId} onHome={goHome}>
              <MessageList key={activeId} onRegenerate={regenerate} />
            </ErrorBoundary>
          )}

          {errorMsg && (
            <div className="mx-4 mb-2 flex items-center gap-2 rounded-xl border border-destructive/25 bg-destructive/10 px-3.5 py-2 text-xs text-destructive sm:mx-6">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              {errorMsg}
            </div>
          )}

          {home&&loadingHistory?<div className="ref-loading" role="status" aria-label="Loading chats"><i/><i/><i/></div>:null}
          {home
          ? <HomeWorkspace onMemory={() => {
              cameFromChat.current = true
              setSettingsStart('Chat')
              window.location.hash = 'settings'
            }}><Composer key={activeId || (pendingCategory ? 'folder:'+pendingCategory : 'new')} home onSubmit={send} onStop={stop}/></HomeWorkspace>
            : <Composer key={activeId||"new"} onSubmit={send} onStop={stop}/>}
        </main>
        <Split/>

        <Studio/>
        <SideDraft key={activeId||'new'} chat={activeId}/>
        {/* Dialogs */}
        <ModelInfoDialog open={showModelInfo} onClose={() => setShowModelInfo(false)} modelName={selectedModel} />
        <ShortcutsDialog open={showShortcuts} onClose={() => setShowShortcuts(false)} />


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
      <DeskInit />
      <Welcome />
      <UpdateBanner />
    </TooltipProvider>
  )
}
