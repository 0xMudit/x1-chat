'use client'
import { useEffect, useRef, useState } from 'react'
import { useStore } from '@/store'
import type { OllamaModel } from '@/types'

interface Props {
  onMenuToggle: () => void
  onShortcuts: () => void
  onExport: () => void
  onModelInfo: () => void
}

export function Header({ onMenuToggle, onShortcuts, onExport, onModelInfo }: Props) {
  const { online, setOnline, selectedModel, setSelectedModel, generating } = useStore()
  const [models, setModels] = useState<string[]>([])
  const [status, setStatus] = useState('Connecting…')
  const [perf, setPerf] = useState<{ tps: number; evalCount: number } | null>(null)
  const loadedRef = useRef(false)

  async function loadModels() {
    try {
      const r = await fetch('/api/models')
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
      setOnline(true)
      setStatus('Connected')
    } catch (e: unknown) {
      setOnline(false)
      setStatus('Not connected')
      if (e instanceof Error) console.error(e.message)
    }
  }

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
  }, [])

  return (
    <header style={{
      height: '64px', flexShrink: 0,
      display: 'flex', alignItems: 'center', gap: '10px',
      padding: '0 22px', borderBottom: '1px solid var(--line)',
      background: 'var(--topbar)',
      backdropFilter: 'blur(18px)', WebkitBackdropFilter: 'blur(18px)',
    }}>
      {/* Mobile menu toggle */}
      <button
        onClick={onMenuToggle}
        className="mobile-only qq-icon-btn"
        style={{ width: '34px', height: '34px', borderRadius: '11px', display: 'grid', placeItems: 'center', color: 'var(--text3)', background: 'none', border: 'none', cursor: 'pointer' }}
        aria-label="Toggle sidebar"
      >
        <svg width="17" height="17" viewBox="0 0 17 17" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
          <path d="M2 4h13M2 8.5h13M2 13h13"/>
        </svg>
      </button>

      {/* Model select */}
      <div style={{ flex: 1, minWidth: 0, display: 'flex' }}>
        <div style={{
          display: 'inline-flex', flexDirection: 'column', alignItems: 'flex-start',
          padding: '6px 13px', maxWidth: '100%', minWidth: 0,
          background: 'var(--surface)', border: '1px solid var(--line)',
          borderRadius: '13px', backdropFilter: 'blur(10px)',
        }}>
          <span style={{ display: 'block', fontSize: '8.5px', letterSpacing: '1.5px', fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', lineHeight: 1, marginBottom: '3px' }}>Active model</span>
          <select
            disabled={generating}
            value={selectedModel}
            onChange={e => setSelectedModel(e.target.value)}
            style={{ border: 'none', background: 'transparent', fontSize: '13.5px', fontWeight: 600, color: 'var(--text)', cursor: 'pointer', maxWidth: '100%', appearance: 'none', WebkitAppearance: 'none', outline: 'none', letterSpacing: '-.1px' }}
          >
            {models.length === 0 && <option value="">Loading…</option>}
            {models.map(m => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
      </div>

      {/* Model info */}
      <button onClick={onModelInfo} className="qq-icon-btn" style={{ width: '34px', height: '34px', flexShrink: 0, borderRadius: '11px', display: 'grid', placeItems: 'center', color: 'var(--text3)', background: 'none', border: 'none', cursor: 'pointer' }} title="Model info" aria-label="Model info">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <circle cx="8" cy="8" r="6.5"/>
          <path d="M8 7v4.5M8 5v.5"/>
        </svg>
      </button>

      {/* Connection status */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', color: 'var(--text2)', whiteSpace: 'nowrap', flexShrink: 0, padding: '6px 11px', background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: '99px' }}>
        <span style={{
          width: '6px', height: '6px', borderRadius: '50%',
          background: online ? 'var(--success)' : 'var(--danger)',
          boxShadow: `0 0 6px ${online ? 'var(--success)' : 'var(--danger)'}`,
          flexShrink: 0, display: 'inline-block',
        }} />
        <span style={{ fontWeight: 500 }}>{status}</span>
        {!online && (
          <button
            onClick={() => { loadedRef.current = false; loadModels() }}
            className="qq-chip"
            style={{ fontSize: '11.5px', padding: '3px 8px', borderRadius: '99px', background: 'transparent', border: '1px solid var(--line)', cursor: 'pointer', color: 'var(--accent)' }}
          >Retry</button>
        )}
      </div>

      {/* Perf overlay */}
      {perf && generating && (
        <div className="perf-pulse" style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', fontWeight: 600, whiteSpace: 'nowrap', color: 'var(--accent)', background: 'var(--accent-lo)', border: '1px solid var(--accent-bd)', borderRadius: '99px', padding: '3px 10px', flexShrink: 0 }}>
          <span>{perf.tps.toFixed(1)} t/s</span>
          <span>{perf.evalCount} tok</span>
        </div>
      )}

      {/* Shortcuts */}
      <button onClick={onShortcuts} className="qq-icon-btn" style={{ width: '34px', height: '34px', flexShrink: 0, borderRadius: '11px', display: 'grid', placeItems: 'center', color: 'var(--text3)', background: 'none', border: 'none', cursor: 'pointer' }} title="Keyboard shortcuts (Ctrl+/)" aria-label="Keyboard shortcuts">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <rect x="1.5" y="3.5" width="13" height="9" rx="2"/>
          <path d="M4 7h1M7 7h1M10 7h1M5.5 10h5"/>
        </svg>
      </button>

      {/* Export */}
      <button onClick={onExport} className="qq-icon-btn" style={{ width: '34px', height: '34px', flexShrink: 0, borderRadius: '11px', display: 'grid', placeItems: 'center', color: 'var(--text3)', background: 'none', border: 'none', cursor: 'pointer' }} title="Export chat" aria-label="Export chat">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M8 2v9M4.5 7.5 8 11l3.5-3.5"/>
          <path d="M2 13h12"/>
        </svg>
      </button>
    </header>
  )
}
