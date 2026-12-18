'use client'
import { useState, useRef } from 'react'
import { useStore } from '@/store'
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

    const menu = [
      {
        label: c.pinned ? 'Unpin' : 'Pin to top',
        danger: false,
        action: () => { updateChat(c.id, { pinned: !c.pinned }); setMenuId(null) },
        icon: <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M9.5 2.5 13.5 6.5 11 7.5 8.5 10 6 7.5 8.5 5 9.5 2.5Z"/><path d="M6 10 2.5 13.5"/></svg>,
      },
      {
        label: 'Rename',
        danger: false,
        action: () => openRename(c),
        icon: <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M11 2.5 13.5 5 6 12.5 2.5 13.5 3.5 10 11 2.5Z"/></svg>,
      },
      {
        label: 'Delete',
        danger: true,
        action: () => handleDelete(c.id),
        icon: <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M2.5 4.5h11M6 4.5V3h4v1.5M4 4.5l.6 8.5h6.8l.6-8.5"/></svg>,
      },
    ]

    return (
      <div
        style={{
          position: 'relative',
          borderRadius: 'var(--r-md)',
          margin: '2px 0',
          background: isActive ? 'var(--active-bg)' : undefined,
          border: isActive ? '1px solid var(--active-bd)' : '1px solid transparent',
          boxShadow: isActive ? 'inset 2px 0 0 var(--accent)' : undefined,
        }}
        className="group qq-chat-row"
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
                background: 'var(--surface2)',
                border: '1px solid var(--accent-bd)',
                borderRadius: 'var(--r-sm)',
                padding: '6px 9px',
                fontSize: '13px',
                color: 'var(--text)',
                outline: 'none',
              }}
            />
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', padding: '3px 4px', gap: '2px' }}>
            {c.pinned && (
              <span style={{ display: 'flex', alignItems: 'center', color: 'var(--accent)', opacity: .85, paddingLeft: '3px' }} title="Pinned">
                <svg width="11" height="11" viewBox="0 0 16 16" fill="currentColor"><path d="M9.5 2 14 6.5l-2 .9-1.9.6-2.7 2.7.4 2.8-1.1 1.1-2.6-2.6L1 15l-1-1 2.9-3.1-2.6-2.6L1.4 7l2.8.4L6.9 4.7l.6-1.9L9.5 2Z"/></svg>
              </span>
            )}
            <button
              disabled={generating}
              onClick={() => { setActiveId(c.id); onClose() }}
              style={{
                flex: 1, minWidth: 0, textAlign: 'left', padding: '8px 8px',
                borderRadius: 'var(--r-sm)', fontSize: '13px', fontWeight: isActive ? 600 : 450,
                color: isActive ? 'var(--text)' : 'var(--text2)',
                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                background: 'none', border: 'none', cursor: 'pointer', letterSpacing: '-.005em',
              }}
            >
              {c.title || 'New chat'}
            </button>
            <button
              onClick={e => { e.stopPropagation(); setMenuId(isMenuOpen ? null : c.id) }}
              className="qq-row-menu qq-icon-btn"
              style={{
                flexShrink: 0, width: '26px', height: '26px', borderRadius: 'var(--r-sm)',
                display: 'grid', placeItems: 'center', fontSize: '15px', color: 'var(--text3)',
                background: 'none', border: 'none', cursor: 'pointer',
                opacity: isMenuOpen ? 1 : undefined,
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
              boxShadow: 'var(--shadow-lg)', minWidth: '160px',
              display: 'flex', flexDirection: 'column', gap: '2px',
              animation: 'fadeUp .15s var(--ease)',
            }}
          >
            {menu.map(item => (
              <button
                key={item.label}
                onClick={item.action}
                className="qq-menu-item"
                style={{
                  display: 'flex', alignItems: 'center', gap: '9px',
                  textAlign: 'left', padding: '8px 10px',
                  borderRadius: 'var(--r-sm)', fontSize: '12.5px', fontWeight: 500,
                  color: item.danger ? 'var(--danger)' : 'var(--text2)',
                  width: '100%', background: 'none', border: 'none', cursor: 'pointer',
                }}
              >{item.icon}{item.label}</button>
            ))}
          </div>
        )}
      </div>
    )
  }

  function ChatList({ list }: { list: Chat[] }) {
    const filtered = filter(list)
    if (!filtered.length)
      return (
        <div style={{ fontSize: '12px', color: 'var(--text3)', padding: '8px 10px', fontStyle: 'italic' }}>
          {q ? 'No matches' : 'No chats yet'}
        </div>
      )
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
          backdropFilter: 'blur(22px)',
          WebkitBackdropFilter: 'blur(22px)',
          borderRight: '1px solid var(--line)',
          display: 'flex', flexDirection: 'column',
          padding: '18px 12px 14px',
          gap: '10px',
          overflow: 'hidden',
          width: '272px',
          flexShrink: 0,
          height: '100vh',
        }}
      >
        {/* Brand */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '4px 6px 14px', borderBottom: '1px solid var(--line)', userSelect: 'none' }}>
          <div style={{
            width: '40px', height: '40px', flexShrink: 0,
            background: 'linear-gradient(135deg, var(--g-start), var(--g-end))',
            borderRadius: '13px', display: 'grid', placeItems: 'center',
            color: '#fff', fontSize: '13px', fontWeight: 800, letterSpacing: '-.4px',
            boxShadow: 'var(--shadow-glow), inset 0 1px 0 rgba(255,255,255,.25)',
          }}>X1</div>
          <div style={{ fontSize: '15.5px', fontWeight: 700, lineHeight: 1.2, color: 'var(--text)', letterSpacing: '-.2px' }}>
            X1 Chat
            <small style={{ display: 'block', fontSize: '8.5px', letterSpacing: '2px', fontWeight: 700, color: 'var(--accent)', textTransform: 'uppercase', marginTop: '3px', opacity: .9 }}>
              Private · Local
            </small>
          </div>
        </div>

        {/* New chat */}
        <button
          disabled={generating}
          onClick={newChat}
          className="qq-new-chat"
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
            padding: '10px 14px',
            border: '1px solid rgba(255,255,255,.14)', borderRadius: 'var(--r-lg)',
            color: '#fff', fontSize: '13.5px', fontWeight: 600,
            background: 'linear-gradient(135deg, var(--g-start), var(--g-end))',
            cursor: 'pointer', flexShrink: 0,
            boxShadow: 'var(--shadow-glow)',
          }}
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <path d="M7 2v10M2 7h10"/>
          </svg>
          New chat
        </button>

        {/* Search */}
        <div style={{ position: 'relative', flexShrink: 0 }}>
          <svg style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)', width: '14px', height: '14px', opacity: .5, pointerEvents: 'none', color: 'var(--text3)' }} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <circle cx="6.5" cy="6.5" r="4"/><path d="M11 11l2.5 2.5"/>
          </svg>
          <input
            type="search"
            placeholder="Search chats…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="qq-search"
            style={{
              width: '100%', padding: '9px 11px 9px 34px',
              background: 'var(--surface)', border: '1px solid var(--line)',
              borderRadius: 'var(--r-md)', fontSize: '13px', color: 'var(--text)',
              outline: 'none',
            }}
          />
        </div>

        {/* Pinned */}
        {pinned.length > 0 && (
          <>
            <div style={{ fontSize: '9.5px', letterSpacing: '1.7px', fontWeight: 700, color: 'var(--text3)', padding: '4px 10px 0', textTransform: 'uppercase', flexShrink: 0 }}>Pinned</div>
            <nav style={{ overflowY: 'auto', maxHeight: '148px', flexShrink: 0 }}>
              <ChatList list={pinned} />
            </nav>
          </>
        )}

        {/* Recent */}
        <div style={{ fontSize: '9.5px', letterSpacing: '1.7px', fontWeight: 700, color: 'var(--text3)', padding: '4px 10px 0', textTransform: 'uppercase', flexShrink: 0 }}>Recent</div>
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
            <button key={label} onClick={action} className="qq-icon-btn" style={{
              display: 'flex', alignItems: 'center', gap: '9px',
              padding: '8px 10px', borderRadius: 'var(--r-md)',
              fontSize: '13px', color: 'var(--text2)', fontWeight: 500,
              background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left',
            }}>
              {icon} {label}
            </button>
          ))}
          <div style={{
            display: 'flex', alignItems: 'center', gap: '7px', fontSize: '10.5px', color: 'var(--text3)',
            margin: '6px 2px 0', padding: '6px 10px', border: '1px solid var(--line)',
            borderRadius: '99px', background: 'var(--surface)', fontWeight: 500,
          }}>
            <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--success)', boxShadow: '0 0 8px var(--success)', flexShrink: 0, display: 'inline-block' }} />
            Local only · No cloud
          </div>
        </div>
      </aside>
    </>
  )
}
