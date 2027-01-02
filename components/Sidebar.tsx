'use client'
import {Resize,toast} from './Refined'
import {period,useLook} from '@/lib/refined'
import {Command,ListChecks,Star} from 'lucide-react'
import { MAX_TITLE_LEN } from '@/lib/validate'
import {focusAfterRender} from '@/lib/focus'
import metadata from '../package.json'
import { FestiveMark } from './NewYear'
import { X1Mark } from './X1Mark'
import { useRef, useState } from 'react'
import {
  Archive, History, MessageSquare, FolderInput, FolderPlus, Moon, MoreHorizontal, Pencil, Pin, PinOff, Plus, Search,
  Layers3, PanelLeftClose, Puzzle, Settings, Sun, Trash2, Upload, X,
} from 'lucide-react'
import { UpdateButton } from '@/components/UpdateBanner'
import { categoryNames, toggleGroup, useDesk, saveDesk } from '@/lib/workspace'
import { Category, CategoryDialog, ChatDestination, chatDrag, GroupHeading, type CategoryAction } from './Categories'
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
  const searchInputRef = useRef<HTMLInputElement>(null)
  const [dragging,setDragging]=useState('')
  const replies=useStore(s=>s.replies)
  const finishDrop=()=>{setDragging('');setSearch('')}
  const [renameId, setRenameId] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<Chat | null>(null)
  const renameInputRef = useRef<HTMLInputElement>(null)

  const desk = useDesk()
  const look=useLook()
  const [selected,select]=useState<string[]|null>(null)
  function batch(target:'archive'|'bin'){
    const d=useDesk.getState()
    const ids=selected?.filter(id=>!replies[id]&&!d.shelves[id]&&savedChats.some(c=>c.id===id))||[]
    if(!ids.length)return
    const shelves={...d.shelves}
    ids.forEach(id=>shelves[id]=target)
    saveDesk({shelves,tabs:d.tabs.filter(id=>!ids.includes(id))})
    if(activeId&&ids.includes(activeId))setActiveId(null)
    select(null)
    toast((target==='archive'?'Archived ':'Moved to trash · ')+ids.length,()=>{
      const next={...useDesk.getState().shelves}
      ids.forEach(id=>{if(next[id]===target)delete next[id]})
      saveDesk({shelves:next})
    })
  }
  const savedChats = chats.filter(c => !c.id.startsWith('temp-') && !desk.shelves[c.id])
  function moveChat(id:string,target?:'archive'|'bin'){
    const current=useDesk.getState()
    const shelves={...current.shelves}
    if(target)shelves[id]=target
    else delete shelves[id]
    saveDesk({shelves,tabs:current.tabs.filter(t=>t!==id)})
    if(target && activeId===id)setActiveId(null)
    if(!target)openRestored(id)
    else if(!current.shelves[id])toast(target==='archive'?'Chat archived':'Moved to trash',()=>{
      if(useDesk.getState().shelves[id]===target)moveChat(id)
    })
  }
  function openRestored(id:string){setSearch('');setActiveId(id);onClose()}

  const names = categoryNames(desk)
  const [action, editCategory] = useState<CategoryAction | null>(null)
  const expanded = (key: string) => !desk.collapsedGroups.includes(key)
  const pinned = savedChats.filter(c => c.pinned && !desk.folders[c.id])
  const recent = savedChats.filter(c => !c.pinned && !desk.folders[c.id])
  const grouped = new Map<string, Chat[]>()
  for (const chat of savedChats) {
    const name = desk.folders[chat.id]
    if (!name) continue
    if (!grouped.has(name)) grouped.set(name, [])
    grouped.get(name)!.push(chat)
  }
  const q = search.trim().toLowerCase()
  const quotedPhrase = q.match(/^"([^"]+)"$/)?.[1]

  function filter(list: Chat[]) {
    if (!q) return list
    if (quotedPhrase) return list.filter(c => (c.title || '').toLowerCase().includes(quotedPhrase))
    return list.filter(c =>
      desk.sideDrafts[c.id]?.some(text=>text.toLowerCase().includes(q)) ||
      (desk.drafts[c.id]||'').toLowerCase().includes(q) ||
      (desk.folders[c.id] || '').toLowerCase().includes(q) ||
      (c.title || '').toLowerCase().includes(q) ||
      c.messages.some(m => (m.content || '').toLowerCase().includes(q))
    )
  }

  const results = q ? filter(savedChats) : []
  function visit(id:string) {
    setActiveId(id)
    onClose()
    focusAfterRender('#promptInput')
  }

  function newChat(category = '') {
    setSearch('')
    if (category) toggleGroup('folder:' + category, true)
    setActiveId(null, category)
    onClose()
    focusAfterRender('#promptInput')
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
            maxLength={MAX_TITLE_LEN}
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
        draggable
        onDragStart={e=>{
          e.dataTransfer.setData(chatDrag,c.id)
          e.dataTransfer.effectAllowed='move'
          setDragging(c.id)
        }}
        onDragEnd={()=>setDragging('')}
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
          onClick={() => selected?select(selected.includes(c.id)?selected.filter(id=>id!==c.id):[...selected,c.id]):visit(c.id)}
          aria-pressed={selected?selected.includes(c.id):undefined}
          aria-current={isActive ? "page" : undefined}
          title={c.title+'\n'+(c.messages.find(m=>m.role==='user')?.content.slice(0,160)||'')}
          className="group/chat flex min-w-0 flex-1 items-center gap-2 rounded-lg px-1.5 py-2 text-left text-[13px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring/60 disabled:pointer-events-none disabled:opacity-50"
        >
          {selected?<span>{selected.includes(c.id)?"☑":"☐"}</span>:c.pinned ? <Pin size={14} className="shrink-0 text-primary"/> : <MessageSquare size={14} className="shrink-0 opacity-70"/>}
          <span className="truncate group-focus-visible/chat:whitespace-normal group-focus-visible/chat:[overflow-wrap:anywhere]">
            {c.title || 'New chat'}
          </span>
          {replies[c.id]&&<span className="reply-state" data-state={replies[c.id]} title={replies[c.id]==='queued'?'Queued':'Replying'} aria-label={replies[c.id]==='queued'?'Queued':'Replying'}/>}

        </button>

        {/* The delete dialog owns the modal focus lock. */}
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              className="h-7 w-7 shrink-0 rounded-lg text-muted-foreground opacity-100 transition-opacity focus-visible:opacity-100 data-[state=open]:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
              aria-label="Chat options"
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
              {selected?<span>{selected.includes(c.id)?"☑":"☐"}</span>:c.pinned ? <PinOff /> : <Pin />}
              {c.pinned ? 'Unpin' : 'Pin to top'}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => editCategory({ type: 'move', id: c.id })}>
              <FolderInput />Move to category
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => openRename(c)}>
              <Pencil />
              Rename
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              disabled={!!replies[c.id]} onSelect={() => moveChat(c.id,'archive')}><Archive/>Archive</DropdownMenuItem>
            <DropdownMenuItem disabled={!!replies[c.id]} onSelect={() => moveChat(c.id,'bin')}
              className="text-destructive focus:bg-destructive/10 focus:text-destructive"
            >
              <Trash2 />
              Move to trash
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
          'fixed inset-y-0 left-0 z-50 flex h-full w-[264px] max-w-[92vw] shrink-0 flex-col border-r border-sidebar-border bg-sidebar transition-transform duration-300 ease-out md:static md:translate-x-0 motion-reduce:transition-none',
          collapsed ? 'md:hidden' : 'md:visible',
          open ? 'translate-x-0 shadow-2xl shadow-black/50' : 'invisible -translate-x-full'
        )}
      >
        <Resize/>
        <div className="sidebar-brand">
          <FestiveMark><X1Mark /></FestiveMark>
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
            onClick={() => newChat()}
            variant="ghost" className="new-chat"
          >
            <Plus strokeWidth={2.2} />
            New chat<span className="ml-auto text-[11px] font-medium opacity-80">Ctrl N</span>
          </Button>
          {dragging && <div className="chat-drop-tray">
            <ChatDestination name="" dragging={dragging} finish={finishDrop}>
              <div className="chat-release">Drop outside categories</div>
            </ChatDestination>
          </div>}
        </div>
        <div className="chat-search">
          <Search size={16} aria-hidden/>
          <Input ref={searchInputRef} type="search" aria-label="Search chats" placeholder="Search chats"
            aria-keyshortcuts="Control+F" value={search} onChange={e=>setSearch(e.target.value)}
            onKeyDown={e=>{
              if(e.nativeEvent.isComposing)return
              if(e.key==='Escape'){
                e.preventDefault()
                e.stopPropagation()
                if(search)setSearch('')
                else { onClose(); document.getElementById('promptInput')?.focus() }
              }
              if((e.key==='Enter'||e.key==='ArrowDown') && results.length){
                e.preventDefault()
                if(e.key==='Enter') visit(results[0].id)
                else document.querySelector<HTMLButtonElement>('#chat-sidebar nav [draggable] > button')?.focus()
              }
            }}/>
          {search ? <button aria-label="Clear search" onClick={()=>{setSearch('');searchInputRef.current?.focus()}}><X size={15}/></button> : <kbd>Ctrl F</kbd>}
        </div>
        <div className="sidebar-groups">
          <div className="sidebar-tools" hidden={!!q}>
          <GroupHeading label="Tools" group="tools" />
          <div hidden={!expanded('tools')}>
                      <button type="button" className="plugin-link" onClick={()=>{onClose();window.dispatchEvent(new Event('x1-commands'))}}><Command size={16}/>Commands <kbd className="ml-auto text-xs opacity-60">Ctrl K</kbd></button>
<button type="button" className="plugin-link" onClick={()=>{onClose();window.dispatchEvent(new Event('x1-studio'))}}><Layers3 size={17}/>Studio</button>
          <Projects onNavigate={onClose}/>
          <button type="button" className="plugin-link" onClick={()=>window.dispatchEvent(new Event('x1-plugins'))}><Puzzle size={17}/>Plugins</button>
          </div>
          </div>
          {look.favorites.length>0&&!q&&<div className="ref-pins">{look.favorites.map(key=><button key={key} onClick={()=>window.dispatchEvent(new CustomEvent('x1-commands',{detail:{favorite:key}}))}><Star size={14}/>{key}</button>)}</div>}
          <nav aria-label="Conversations">
            {selected&&<div className="ref-bulk"><span>{selected.length}</span><button disabled={!selected.length} onClick={()=>batch('archive')}>Archive</button><button disabled={!selected.length} onClick={()=>batch('bin')}>Trash</button><button onClick={()=>select(null)}>Cancel</button></div>}
            <div hidden={!!q && !dragging}>
              <GroupHeading label="Categories" group="categories">
                {!!savedChats.length&&<button aria-label="Select chats" title="Select chats" onClick={()=>select(selected?null:[])}><ListChecks size={16}/></button>}
                {!!names.length && <button title="New category" aria-label="New category"
                  onClick={() => editCategory({ type: 'create' })}><FolderPlus size={16} /></button>}
              </GroupHeading>
              {!names.length && expanded('categories') && <button className="category-create" aria-label="New category" onClick={()=>editCategory({type:"create"})}><Plus size={15}/>New category</button>}
              {(expanded('categories')||dragging) && names.map(name => {
                const items = grouped.get(name) || []
                items.sort((a,b) => Number(b.pinned) - Number(a.pinned))
                return <ChatDestination key={name} name={name} dragging={dragging} finish={finishDrop}>
                  <Category name={name} count={items.length} start={() => newChat(name)} edit={editCategory}>
                    {items.map(renderChatRow)}
                  </Category>
                </ChatDestination>
              })}
            </div>
            {q ? <>
              <div role="status" className="search-summary">{results.length} {results.length===1?'result':'results'}</div>
              {results.length ? <div>{results.map(renderChatRow)}</div> :
                <p className="search-empty">No matching chats. Try a title, category or phrase.</p>}
            </> : <>
              <ChatDestination name="" dragging={dragging} finish={finishDrop}>
              {!!pinned.length && <>
                <GroupHeading label="Pinned" group="pinned" />
                {expanded('pinned') && renderChatList(pinned)}
              </>}
              {!!recent.length && <>
                <GroupHeading label="Recent" group="recent" />
                {expanded('recent') && ['Today','Yesterday','Last 7 days','Earlier'].map(title=>{
                  const rows=recent.filter(c=>period(c.createdAt)===title)
                  return rows.length?<div key={title}><div className="ref-period">{title}</div>{renderChatList(rows)}</div>:null
                })}
              </>}
              </ChatDestination>
              {(['archive','bin'] as const).map(place=>{
                const rows=chats.filter(c=>desk.shelves[c.id]===place)
                return rows.length>0&&<details key={place} className="my-2 rounded-xl border p-2 text-sm">
                  <summary className="cursor-pointer py-1 text-muted-foreground">{place==='archive'?'Archive':'Trash'} · {rows.length}</summary>
                  {place==='bin'&&<p className="my-2 text-xs text-muted-foreground">Kept on this device until permanently deleted. Excluded from new backups.</p>}
                  {rows.map(c=><div key={c.id} className="flex items-center gap-2 py-2">
                    <span className="min-w-0 flex-1 truncate" title={c.title}>{c.title||'New chat'}</span>
                    <button className="text-xs text-primary" onClick={()=>moveChat(c.id)}>Restore</button>
                    <button disabled={!!replies[c.id]} aria-label={(place==='bin'?'Permanently delete ':'Move to trash ')+c.title} className="p-1 hover:text-destructive" onClick={()=>place==='bin'?setDeleteTarget(c):moveChat(c.id,'bin')}><Trash2 size={14}/></button>
                  </div>)}
                </details>
              })}
            </>}
          </nav>
        </div>
        {action && <CategoryDialog action={action} done={changed => {
          if (changed) setSearch('')
          editCategory(null)
        }} />}

        <div className="sidebar-footer">
          <button type="button" onClick={onSettings} aria-label="Settings" className="settings-link">
            <Settings size={18} />
            <span>Settings</span>{look.name.trim()&&<small className="ml-auto truncate">{look.name.trim()}</small>}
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
            <AlertDialogTitle>Permanently delete chat?</AlertDialogTitle>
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
