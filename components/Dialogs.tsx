'use client'
import { useEffect, useRef, useState } from 'react'
import { useStore, DEFAULTS } from '@/store'
import type { Settings, ModelInfo } from '@/types'

/* ── shared dialog shell ── */
function Dialog({ open, onClose, children, title }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (open) el.showModal()
    else el.close()
  }, [open])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const handler = () => onClose()
    el.addEventListener('cancel', handler)
    return () => el.removeEventListener('cancel', handler)
  }, [onClose])

  const dialogStyle: React.CSSProperties = {
    background: 'var(--surface2)', color: 'var(--text)',
    border: '1px solid var(--line2)', borderRadius: '22px',
    padding: '26px 28px', width: 'min(490px, calc(100% - 24px))',
    backdropFilter: 'blur(24px)', WebkitBackdropFilter: 'blur(24px)',
    boxShadow: 'var(--shadow-xl), inset 0 1px 0 rgba(255,255,255,.06)',
    animation: 'dialogIn .2s var(--ease)',
    maxHeight: '90vh', overflowY: 'auto',
  }

  return (
    <dialog ref={ref} style={dialogStyle}>
      <style>{`dialog::backdrop { background: rgba(4,4,10,.72); backdrop-filter: blur(8px); } @keyframes dialogIn { from { opacity: 0; transform: scale(.96) translateY(-8px); } to { opacity: 1; transform: none; } }`}</style>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
        <h2 style={{ fontSize: '17px', fontWeight: 700, letterSpacing: '-.3px' }}>{title}</h2>
        <button onClick={onClose} className="qq-icon-btn" style={{ width: '32px', height: '32px', borderRadius: '10px', display: 'grid', placeItems: 'center', color: 'var(--text3)', background: 'none', border: 'none', cursor: 'pointer' }} aria-label="Close">
          <svg width="14" height="14" viewBox="0 0 14 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none"><path d="M2 2l10 10M12 2 2 12"/></svg>
        </button>
      </div>
      {children}
    </dialog>
  )
}

/* ── Settings dialog ── */
export function SettingsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { settings, setSettings } = useStore()
  const [form, setForm] = useState<Settings>(settings)

  useEffect(() => { if (open) setForm(settings) }, [open])

  function input(key: keyof Settings) {
    return {
      value: String(form[key]),
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const val = e.target.type === 'checkbox' ? (e.target as HTMLInputElement).checked : (e.target.type === 'number' ? Number(e.target.value) : e.target.value)
        setForm(f => ({ ...f, [key]: val }))
      },
    }
  }

  const labelStyle: React.CSSProperties = { display: 'grid', gap: '5px', fontSize: '12.5px', fontWeight: 600, color: 'var(--text2)', marginBottom: '14px' }
  const inputStyle: React.CSSProperties = { background: 'var(--surface)', border: '1px solid var(--line2)', borderRadius: 'var(--r-md)', padding: '8px 11px', width: '100%', color: 'var(--text)', fontSize: '13.5px', outline: 'none', fontFamily: 'inherit' }

  return (
    <Dialog open={open} onClose={onClose} title="Settings">
      <p style={{ fontSize: '13px', color: 'var(--text2)', marginBottom: '16px', lineHeight: 1.6 }}>
        Changes apply from your next message. Set max tokens to −1 for no generation limit.
      </p>
      <label style={labelStyle}>System prompt<textarea {...input('system')} rows={4} placeholder="You are a helpful assistant." style={{ ...inputStyle, resize: 'vertical' }} /></label>
      <label style={labelStyle}>Context window (tokens)<input type="number" min={512} max={262144} {...input('ctx')} style={inputStyle} /></label>
      <label style={labelStyle}>Max output tokens<input type="number" min={-1} max={262144} {...input('predict')} style={inputStyle} /></label>
      <label style={labelStyle}>Temperature<input type="number" min={0} max={2} step={0.05} {...input('temp')} style={inputStyle} /></label>
      <label style={{ display: 'flex', alignItems: 'center', gap: '9px', fontSize: '13px', fontWeight: 500, color: 'var(--text2)', marginBottom: '10px', cursor: 'pointer' }}>
        <input type="checkbox" checked={form.showPerf} onChange={e => setForm(f => ({ ...f, showPerf: e.target.checked }))} style={{ width: '15px', height: '15px', accentColor: 'var(--accent)' }} />
        Show performance stats
      </label>
      <label style={{ display: 'flex', alignItems: 'center', gap: '9px', fontSize: '13px', fontWeight: 500, color: 'var(--text2)', marginBottom: '10px', cursor: 'pointer' }}>
        <input type="checkbox" checked={form.autoTitle} onChange={e => setForm(f => ({ ...f, autoTitle: e.target.checked }))} style={{ width: '15px', height: '15px', accentColor: 'var(--accent)' }} />
        Auto-generate chat titles
      </label>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '20px', paddingTop: '16px', borderTop: '1px solid var(--line)' }}>
        <button onClick={() => setForm(DEFAULTS)} className="qq-chip" style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 12px', borderRadius: '11px', fontSize: '13px', color: 'var(--text2)', background: 'none', border: '1px solid transparent', cursor: 'pointer' }}>Reset defaults</button>
        <button onClick={() => { setSettings(form); onClose() }} className="qq-new-chat" style={{ background: 'linear-gradient(135deg, var(--g-start), var(--g-end))', color: '#fff', fontWeight: 700, borderRadius: '11px', padding: '9px 20px', fontSize: '13.5px', border: '1px solid rgba(255,255,255,.14)', cursor: 'pointer', boxShadow: 'var(--shadow-glow)' }}>Save settings</button>
      </div>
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
    <Dialog open={open} onClose={onClose} title="Model info">
      {loading && <p style={{ color: 'var(--text3)' }}>Loading…</p>}
      {error   && <p style={{ color: 'var(--danger)' }}>Error: {error}</p>}
      {info && (
        <>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <tbody>
              {rows.map(([k, v]) => (
                <tr key={k as string} style={{ borderBottom: '1px solid var(--line)' }}>
                  <td style={{ color: 'var(--text3)', padding: '7px 14px 7px 0', fontWeight: 600, whiteSpace: 'nowrap', width: '40%' }}>{k}</td>
                  <td style={{ padding: '6px 4px' }}>{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {info.modelfile && (
            <>
              <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text3)', letterSpacing: '1px', textTransform: 'uppercase', margin: '16px 0 6px' }}>Modelfile (truncated)</div>
              <pre style={{ background: 'var(--surface)', border: '1px solid var(--line2)', borderRadius: 'var(--r-md)', padding: '12px 14px', fontSize: '12px', overflow: 'auto', maxHeight: '200px', fontFamily: 'Consolas, monospace', whiteSpace: 'pre', color: 'var(--text2)' }}>{info.modelfile.slice(0, 2000)}</pre>
            </>
          )}
        </>
      )}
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
    ['Ctrl + F', 'Search chats'],
    ['Ctrl + E', 'Export chat'],
    ['Ctrl + ,', 'Settings'],
    ['Escape', 'Close / stop generation'],
    ['Ctrl + ↑ / ↓', 'Switch chat'],
  ]
  return (
    <Dialog open={open} onClose={onClose} title="Keyboard shortcuts">
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <tbody>
          {shortcuts.map(([k, v]) => (
            <tr key={k} style={{ borderBottom: '1px solid var(--line)' }}>
              <td style={{ padding: '10px 6px', fontSize: '13px', width: '44%' }}>
                <kbd style={{ display: 'inline-block', background: 'var(--surface)', border: '1px solid var(--line2)', borderBottomWidth: '2px', borderRadius: 'var(--r-sm)', padding: '2px 7px', fontSize: '11.5px', fontFamily: 'Consolas, monospace', whiteSpace: 'nowrap', color: 'var(--text2)' }}>{k}</kbd>
              </td>
              <td style={{ padding: '10px 6px', fontSize: '13px' }}>{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Dialog>
  )
}

/* ── Export menu ── */
export function ExportMenu({ onMd, onJson, onClose }: { onMd: () => void; onJson: () => void; onClose: () => void }) {
  useEffect(() => {
    const handler = () => onClose()
    setTimeout(() => document.addEventListener('click', handler), 10)
    return () => document.removeEventListener('click', handler)
  }, [onClose])

  return (
    <div style={{ position: 'fixed', zIndex: 100, right: '20px', top: '72px', background: 'var(--surface2)', border: '1px solid var(--line2)', borderRadius: 'var(--r-lg)', padding: '6px', minWidth: '175px', boxShadow: 'var(--shadow-lg)', backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)', display: 'flex', flexDirection: 'column', gap: '2px', animation: 'fadeUp .15s var(--ease)' }}>
      {[['Export Markdown', onMd], ['Export JSON', onJson]].map(([label, handler]) => (
        <button key={label as string} onClick={handler as () => void} className="qq-menu-item" style={{ textAlign: 'left', padding: '8px 11px', borderRadius: 'var(--r-sm)', fontSize: '13px', color: 'var(--text2)', background: 'none', border: 'none', cursor: 'pointer' }}>{label as string}</button>
      ))}
    </div>
  )
}
