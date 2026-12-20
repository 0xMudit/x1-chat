'use client'
import metadata from '../package.json'
import { X1Mark } from './X1Mark'
import { useRef, useState } from 'react'
import {
  History, Moon, MoreHorizontal, Pencil, Pin, PinOff, Plus, Search,
  PanelLeftClose, Settings, Sun, Trash2, Upload, X,
} from 'lucide-react'
import { UpdateButton } from '@/components/UpdateBanner'
import { Projects } from '@/components/Projects'
import { useStore } from '@/store'
import type { Chat } from '@/types'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'

interface Props {
  collapsed: boolean
  open: boolean
  onClose: () => void
  onDesktopToggle: () => void
  onSettings: () => void
  onImport: () => void
}

export function Sidebar({ collapsed, open, onClose, onDesktopToggle, onSettings, onImport }: Props) {
  const {
    chats, activeId, generating, theme,
    setActiveId, updateChat, deleteChat, toggleTheme,
  } = useStore()

  const [search, setSearch] = useState('')
  const [renameId, setRenameId] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<Chat | null>(null)
  const renameInputRef = useRef<HTMLInputElement>(null)

  const savedChats = chats.filter(c => !c.id.startsWith('temp-'))
  const pinned = savedChats.filter(c => c.pinned)
  const unpinned = savedChats.filter(c => !c.pinned)
  const q = search.trim().toLowerCase()

  function filter(list: Chat[]) {
    if (!q) return list
    return list.filter(c =>
      (c.title || '').toLowerCase().includes(q) ||
      c.messages.some(m => (m.content || '').toLowerCase().includes(q))
    )
  }

  function newChat() {
    if (generating) return
    setSearch('')
    setActiveId(null)
    onClose()
    requestAnimationFrame(() => document.getElementById('promptInput')?.focus())
  }

  function openRename(c: Chat) {
    setRenameId(c.id)
    setRenameValue(c.title || '')
  }

  function submitRename() {
    if (!renameId) return
    const title = renameValue.trim()
    if (title) updateChat(renameId, { title })
    setRenameId(null)
  }

  function renderChatRow(c: Chat) {
    const isActive = c.id === activeId

    if (renameId === c.id) {
      return (
        <div key={c.id} className="px-1 py-0.5">
          <Input
            ref={renameInputRef}
            autoFocus
            onFocus={e => e.currentTarget.select()}
            aria-label="Chat title"
            value={renameValue}
            onChange={e => setRenameValue(e.target.value)}
            onBlur={submitRename}
            onKeyDown={e => {
              if (e.key === 'Enter') submitRename()
              if (e.key === 'Escape') setRenameId(null)
            }}
            className="h-8 text-[13px]"
          />
        </div>
      )
    }

    return (
      <div key={c.id}
        className={cn(
          'group relative flex items-center gap-1 rounded-[10px] px-1 transition-colors',
          isActive
            ? 'bg-sidebar-accent text-sidebar-accent-foreground'
            : 'text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground'
        )}
      >
        {isActive && (
          <span className="absolute left-0.5 top-1/2 h-4 w-[2.5px] -translate-y-1/2 rounded-full bg-primary" />
        )}
        <button
          disabled={generating}
          onClick={() => { setActiveId(c.id); onClose() }}
          className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-1.5 py-2 text-left text-[13px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring/60 disabled:pointer-events-none disabled:opacity-50"
        >
          <span className="truncate">{c.title || 'New chat'}</span>
          {c.pinned && <Pin className="h-3 w-3 shrink-0 text-primary/80" />}
        </button>

        {/* The delete dialog owns the modal focus lock. */}
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              className="h-7 w-7 shrink-0 rounded-lg text-muted-foreground opacity-100 transition-opacity focus-visible:opacity-100 data-[state=open]:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
              aria-label="Chat options" disabled={generating}
            >
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            className="w-44"
            onCloseAutoFocus={e => {
              // The rename field replaces the trigger and already has focus.
              if (renameInputRef.current) e.preventDefault()
            }}
          >
            <DropdownMenuItem onSelect={() => updateChat(c.id, { pinned: !c.pinned })}>
              {c.pinned ? <PinOff /> : <Pin />}
              {c.pinned ? 'Unpin' : 'Pin to top'}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => openRename(c)}>
              <Pencil />
              Rename
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() => setDeleteTarget(c)}
              className="text-destructive focus:bg-destructive/10 focus:text-destructive"
            >
              <Trash2 />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    )
  }

  function renderChatList(list: Chat[]) {
    const filtered = filter(list)
    if (!filtered.length) return null
    return (
      <div className="space-y-0.5">
        {filtered.map(renderChatRow)}
      </div>
    )
  }

  return (
    <>
      <aside
        id="chat-sidebar"
        aria-label="Chat sidebar"
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex h-full w-[248px] shrink-0 flex-col border-r border-sidebar-border bg-sidebar transition-transform duration-300 ease-out md:static md:translate-x-0 motion-reduce:transition-none',
          collapsed ? 'md:hidden' : 'md:visible',
          open ? 'translate-x-0 shadow-2xl shadow-black/50' : 'invisible -translate-x-full'
        )}
      >
        {/* Brand */}
        <div className="sidebar-brand">
          <X1Mark />
          <span className="truncate"><span className="sr-only">X1 </span>Chat</span>
          <button type="button" onClick={()=>window.dispatchEvent(new Event('x1-changelog'))}
            aria-label="View changelog" title={'What’s new in v' + metadata.version}>
            Beta {metadata.version.split('.').pop()}
          </button>
          <Button variant="ghost" size="icon" className="ml-auto hidden shrink-0 md:inline-flex"
            onClick={onDesktopToggle} aria-label="Collapse sidebar" title="Collapse sidebar (Ctrl+B)"><PanelLeftClose size={18}/></Button>
          <Button variant="ghost" size="icon" className="ml-auto shrink-0 md:hidden"
            onClick={onClose} aria-label="Close sidebar"><X size={18}/></Button>
        </div>

        <div className="sidebar-actions">
          <Button
            onClick={newChat}
            disabled={generating}
            variant="ghost" className="new-chat"
          >
            <Plus strokeWidth={2.2} />
            New chat<span className="ml-auto text-[11px] font-medium opacity-80">Ctrl N</span>
          </Button>

          <div className="relative">
            <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              type="search"
              placeholder="Search chats"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="h-9 pl-10" aria-label="Search chats"
            />
          </div>
        </div>

        <Projects onNavigate={onClose}/>
        {/* Chat lists */}
        <nav className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-3 pb-2">
          {savedChats.length > 0 && (
            <>
              {filter(pinned).length > 0 && (
                <>
                  <div className="px-2 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                    Pinned
                  </div>
                  {renderChatList(pinned)}
                </>
              )}
              {filter(unpinned).length > 0 && (
                <>
                  <div className="px-2 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                    Recent
                  </div>
                  {renderChatList(unpinned)}
                </>
              )}
              {q && filter(savedChats).length === 0 && (
                <p className="px-2.5 py-2 text-xs text-muted-foreground">
                  No chats match “{search.trim()}”
                </p>
              )}
            </>
          )}
        </nav>

        <div className="sidebar-footer">
          <button type="button" onClick={onSettings} aria-label="Settings" className="settings-link">
            <Settings size={18} />
            <span>Settings</span>
          </button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="More options" title="Import, appearance and updates">
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="end" className="w-56">
              <DropdownMenuItem onSelect={onImport} disabled={generating}><Upload />Import chat</DropdownMenuItem>
              <DropdownMenuItem onSelect={()=>window.dispatchEvent(new Event('x1-changelog'))}>
                <History />What’s new
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={toggleTheme}>
                {theme === 'dark' ? <Sun /> : <Moon />}
                {theme === 'dark' ? 'Light appearance' : 'Dark appearance'}
              </DropdownMenuItem>
              <UpdateButton />
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </aside>

      {/* Delete confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={o => { if (!o) setDeleteTarget(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete chat?</AlertDialogTitle>
            <AlertDialogDescription>
              “{deleteTarget?.title || 'New chat'}” and its messages will be permanently removed from this device.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => { if (deleteTarget) deleteChat(deleteTarget.id); setDeleteTarget(null) }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
