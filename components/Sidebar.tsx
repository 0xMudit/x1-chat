'use client'
import { useState, useRef } from 'react'
import { useStore } from '@/store'
import { uid, autoTitle } from '@/lib/utils'
import type { Chat } from '@/types'

interface Props {
  open: boolean
  onClose: () => void
  onSettings: () => void
  onImport: () => void
}

export function Sidebar({ open, onClose, onSettings, onImport }: Props) {
  const {
    chats, activeId, generating, theme,
    setActiveId, addChat, updateChat, deleteChat, toggleTheme,
  } = useStore()

  const [search, setSearch] = useState('')
  const [renameId, setRenameId] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [menuId, setMenuId] = useState<string | null>(null)
  const renameInputRef = useRef<HTMLInputElement>(null)

  const pinned   = chats.filter(c => c.pinned)
  const unpinned = chats.filter(c => !c.pinned)
  const q        = search.trim().toLowerCase()

  function filter(list: Chat[]) {
    if (!q) return list
    return list.filter(c =>
      (c.title || '').toLowerCase().includes(q) ||
      c.messages.some(m => (m.content || '').toLowerCase().includes(q))
    )
  }

  function newChat() {
    if (generating) return
    setActiveId(null)
    onClose()
  }

  function openRename(c: Chat) {
    setMenuId(null)
    setRenameId(c.id)
    setRenameValue(c.title || '')
    setTimeout(() => renameInputRef.current?.select(), 50)
  }

  function submitRename() {
    if (!renameId) return
    const title = renameValue.trim()
    if (title) updateChat(renameId, { title })
    setRenameId(null)
  }

  function handleDelete(id: string) {
    setMenuId(null)
    if (!confirm('Delete this chat?')) return
    deleteChat(id)
  }

  function ChatRow({ c }: { c: Chat }) {
    const isActive = c.id === activeId
    const isMenuOpen = menuId === c.id

    return (
      <div
        style={{
          position: 'relative',
          borderRadius: 'var(--r-md)',
          margin: '1px 0',
          background: isActive ? 'var(--active-bg)' : undefined,
          border: isActive ? '1px solid var(--active-bd)' : '1px solid transparent',
          transition: 'background .12s',
        }}
        className="group"
      >
        {renameId === c.id ? (
          <div style={{ padding: '4px 6px' }}>
            <input
              ref={renameInputRef}
              value={renameValue}
              onChange={e => setRenameValue(e.target.value)}
              onBlur={submitRename}
              onKeyDown={e => {
                if (e.key === 'Enter') submitRename()
                if (e.key === 'Escape') setRenameId(null)
              }}
              style={{
                width: '100%',
                background: 'var(--surface)',
                border: '1px solid var(--accent-bd)',
                borderRadius: 'var(--r-sm)',
                padding: '5px 8px',
                fontSize: '13px',
                color: 'var(--text)',
                outline: 'none',
              }}
            />
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', padding: '2px 4px', gap: '2px' }}>
            {c.pinned && <span style={{ fontSize: '10px', padding: '0 2px', opacity: .7 }}>📌</span>}
            <button
              disabled={generating}
              onClick={() => { setActiveId(c.id); onClose() }}
              style={{
                flex: 1, minWidth: 0, textAlign: 'left', padding: '7px 6px',
                borderRadius: 'var(--r-sm)', fontSize: '13px', fontWeight: isActive ? 600 : 450,
                color: isActive ? 'var(--text)' : 'var(--text2)',
                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                background: 'none', border: 'none', cursor: 'pointer',
              }}
            >
              {c.title || 'New chat'}
            </button>
            <button
              onClick={e => { e.stopPropagation(); setMenuId(isMenuOpen ? null : c.id) }}
              style={{
                flexShrink: 0, width: '26px', height: '26px', borderRadius: 'var(--r-sm)',
                display: 'grid', placeItems: 'center', fontSize: '15px', color: 'var(--text3)',
                background: 'none', border: 'none', cursor: 'pointer',
                transition: 'opacity .12s, background .12s',
              }}
              aria-label="Chat options"
            >⋮</button>
          </div>
        )}

        {isMenuOpen && (
          <div
            style={{
              position: 'absolute', left: 0, top: '100%', zIndex: 60,
              background: 'var(--surface2)', border: '1px solid var(--line2)',
              borderRadius: 'var(--r-lg)', padding: '5px',
              boxShadow: 'var(--shadow-lg)', minWidth: '155px',
              display: 'flex', flexDirection: 'column', gap: '2px',
              animation: 'fadeUp .15s var(--ease)',
            }}
          >
            {(['📌 ' + (c.pinned ? 'Unpin' : 'Pin'), '✏ Rename', '🗑 Delete'] as const).map((label) => (
              <button
                key={label}
                onClick={() => {
                  if (label.includes('Pin')) { updateChat(c.id, { pinned: !c.pinned }); setMenuId(null) }
                  else if (label.includes('Rename')) openRename(c)
                  else handleDelete(c.id)
                }}
                style={{
                  display: 'flex', alignItems: 'center', gap: '8px',
                  textAlign: 'left', padding: '7px 10px',
                  borderRadius: 'var(--r-sm)', fontSize: '13px',
                  color: label.includes('Delete') ? 'var(--danger)' : 'var(--text2)',
                  width: '100%', background: 'none', border: 'none', cursor: 'pointer',
                  transition: 'background .1s, color .1s',
                }}
              >{label}</button>
            ))}
          </div>
        )}
      </div>
    )
  }

  function ChatList({ list }: { list: Chat[] }) {
    const filtered = filter(list)
    if (!filtered.length)
      return <div style={{ fontSize: '12px', color: 'var(--text3)', padding: '8px 10px', fontStyle: 'italic' }}>{q ? 'No matches' : 'No chats yet'}</div>
    return <>{filtered.map(c => <ChatRow key={c.id} c={c} />)}</>
  }

  return (
    <>
      {/* Mobile overlay */}
      {open && (
        <div
          onClick={onClose}
          style={{
            display: 'none',
            position: 'fixed', inset: 0, zIndex: 199,
            background: 'rgba(0,0,0,.55)',
            backdropFilter: 'blur(2px)',
          }}
          className="sidebar-overlay-mobile"
        />
      )}

      <aside
        style={{
          background: 'var(--side)',
          borderRight: '1px solid var(--line)',
          display: 'flex', flexDirection: 'column',
          padding: '16px 10px 12px',
          gap: '8px',
          overflow: 'hidden',
          width: '260px',
          flexShrink: 0,
          height: '100vh',
        }}
      >
        {/* Brand */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '11px', padding: '6px 8px 14px', borderBottom: '1px solid var(--line)', userSelect: 'none' }}>
          <div style={{
            width: '38px', height: '38px', flexShrink: 0,
            background: 'linear-gradient(135deg, var(--g-start), var(--g-end))',
            borderRadius: 'var(--r-md)', display: 'grid', placeItems: 'center',
            color: '#fff', fontSize: '14px', fontWeight: 800, letterSpacing: '-.5px',
            boxShadow: '0 4px 12px rgba(99,102,241,.35)',
          }}>QQ</div>
          <div style={{ fontSize: '16px', fontWeight: 700, lineHeight: 1.2, color: 'var(--text)' }}>
            QQ Chat
            <small style={{ display: 'block', fontSize: '9px', letterSpacing: '1.8px', fontWeight: 600, color: 'var(--text3)', textTransform: 'uppercase', marginTop: '2px' }}>
              PRIVATE · LOCAL
            </small>
          </div>
        </div>

        {/* New chat */}
        <button
          disabled={generating}
          onClick={newChat}
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '7px',
            padding: '9px 14px',
            border: '1.5px dashed var(--accent-bd)', borderRadius: 'var(--r-lg)',
            color: 'var(--accent)', fontSize: '13.5px', fontWeight: 600,
            background: 'none', cursor: 'pointer', flexShrink: 0,
            transition: 'background .15s, border-color .15s',
          }}
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <path d="M7 2v10M2 7h10"/>
          </svg>
          New chat
        </button>

        {/* Search */}
        <div style={{ position: 'relative', flexShrink: 0 }}>
          <svg style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', width: '14px', height: '14px', opacity: .45, pointerEvents: 'none' }} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <circle cx="6.5" cy="6.5" r="4"/><path d="M11 11l2.5 2.5"/>
          </svg>
          <input
            type="search"
            placeholder="Search chats…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{
              width: '100%', padding: '8px 10px 8px 32px',
              background: 'var(--surface)', border: '1px solid var(--line)',
              borderRadius: 'var(--r-md)', fontSize: '13px', color: 'var(--text)',
              outline: 'none',
            }}
          />
        </div>

        {/* Pinned */}
        <div style={{ fontSize: '10px', letterSpacing: '1.5px', fontWeight: 700, color: 'var(--text3)', padding: '2px 10px 0', textTransform: 'uppercase', flexShrink: 0 }}>Pinned</div>
        <nav style={{ overflowY: 'auto', maxHeight: '148px', flexShrink: 0 }}>
          <ChatList list={pinned} />
        </nav>

        {/* Recent */}
        <div style={{ fontSize: '10px', letterSpacing: '1.5px', fontWeight: 700, color: 'var(--text3)', padding: '2px 10px 0', textTransform: 'uppercase', flexShrink: 0 }}>Recent</div>
        <nav style={{ overflowY: 'auto', flex: 1, minHeight: 0 }}>
          <ChatList list={unpinned} />
        </nav>

        {/* Bottom actions */}
        <div style={{ borderTop: '1px solid var(--line)', paddingTop: '10px', display: 'flex', flexDirection: 'column', gap: '2px', flexShrink: 0 }}>
          {[
            { label: 'Import chat', icon: <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M8 2v9M4 7l4 4 4-4"/><path d="M2 13h12"/></svg>, action: onImport },
            { label: 'Settings', icon: <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="8" cy="8" r="2.5"/><path d="M8 1v2M8 13v2M1 8h2M13 8h2M2.93 2.93l1.41 1.41M11.66 11.66l1.41 1.41M2.93 13.07l1.41-1.41M11.66 4.34l1.41-1.41"/></svg>, action: onSettings },
            { label: 'Switch theme', icon: <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M8 1a7 7 0 1 0 0 14V1Z" fill="currentColor" stroke="none" opacity=".5"/><circle cx="8" cy="8" r="7"/></svg>, action: toggleTheme },
          ].map(({ label, icon, action }) => (
            <button key={label} onClick={action} style={{
              display: 'flex', alignItems: 'center', gap: '8px',
              padding: '7px 10px', borderRadius: 'var(--r-md)',
              fontSize: '13px', color: 'var(--text2)',
              background: 'none', border: 'none', cursor: 'pointer',
              transition: 'background .12s, color .12s',
            }}>
              {icon} {label}
            </button>
          ))}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--text3)', padding: '7px 10px 2px' }}>
            <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--success)', boxShadow: '0 0 6px var(--success)', flexShrink: 0, display: 'inline-block' }} />
            Local only · No cloud
          </div>
        </div>
      </aside>
    </>
  )
}
