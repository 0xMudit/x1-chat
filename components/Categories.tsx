'use client'
import {useLook,setLook,placeBefore} from '@/lib/refined'

import { useState, type ReactNode } from 'react'
import { ChevronDown, ChevronRight, Folder, FolderOpen, MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react'
import { useStore } from '@/store'
import { assignCategory, categoryNames, editCategory, saveDesk, toggleGroup, useDesk } from '@/lib/workspace'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './ui/dropdown-menu'
import { Button } from './ui/button'
import { Input } from './ui/input'

export type CategoryAction =
  | { type: 'create' }
  | { type: 'move'; id: string }
  | { type: 'rename' | 'remove' | 'instructions'; name: string }

export const chatDrag = 'application/x-x1-chat'

export function ChatDestination({ name, dragging, finish, children }: {
  name: string; dragging: string; finish: () => void; children: ReactNode
}) {
  const [over,setOver] = useState(false)
  return <div className="chat-destination" data-over={!!dragging && over}
    onDragOver={e => {
      if (!dragging || !e.dataTransfer.types.includes(chatDrag)) return
      e.preventDefault()
      e.dataTransfer.dropEffect = 'move'
      setOver(true)
    }}
    onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node|null)) setOver(false) }}
    onDrop={e => {
      if (!dragging || e.dataTransfer.getData(chatDrag) !== dragging) return
      e.preventDefault()
      setOver(false)
      if (useStore.getState().chats.some(c=>c.id===dragging)) assignCategory(dragging,name)
      finish()
    }}>{children}</div>
}

export function GroupHeading({ label, group, children }: { label: string; group: string; children?: ReactNode }) {
  const open = useDesk(d => !d.collapsedGroups.includes(group))
  const Chevron = open ? ChevronDown : ChevronRight
  return <div className="group-heading">
    <button type="button" aria-expanded={open} onClick={() => toggleGroup(group)}>
      {label}<Chevron size={14} aria-hidden="true" />
    </button>
    {children}
  </div>
}

export function Category({ name, count, start, edit, children }: {
  name: string; count: number; start: () => void; edit: (value: CategoryAction) => void; children: ReactNode
}) {
  const badge=useLook(s=>s.badges['folder:'+name])
  const group = 'folder:' + name
  const open = useDesk(d => !d.collapsedGroups.includes(group))
  const hasInstructions = useDesk(d=>!!d.notes['p:'+name]?.trim())
  const Icon = open ? FolderOpen : Folder
  return <section className="category">
    <div className="category-head" draggable
      onDragStart={e=>{e.dataTransfer.setData('application/x-x1-category',name);e.dataTransfer.effectAllowed='move'}}
      onDragOver={e=>{if(e.dataTransfer.types.includes('application/x-x1-category'))e.preventDefault()}}
      onDrop={e=>{
        const from=e.dataTransfer.getData('application/x-x1-category')
        if(!from)return
        e.stopPropagation();e.preventDefault()
        saveDesk({categories:placeBefore(categoryNames(useDesk.getState()),from,name)})
      }}>
      <button type="button" title={name} aria-label={name} aria-expanded={open} onClick={() => toggleGroup(group)}>
        {badge?<span style={{color:badge.slice(1)}}>{badge[0]}</span>:<Icon size={16} />}<span className="truncate">{name}</span>
        {hasInstructions&&<span aria-label="Has instructions" title="Category instructions active" className="size-1.5 shrink-0 rounded-full bg-primary"/>}
        <small>{count}</small>
      </button>
      <button type="button" aria-label={'New chat in ' + name} title={'New chat in ' + name} onClick={start}><Plus size={15} /></button>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <button type="button" aria-label={'Options for ' + name} title="Category options"><MoreHorizontal size={16} /></button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuItem onSelect={() => edit({ type: 'instructions', name })}><Pencil />Category instructions</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => edit({ type: 'rename', name })}><Pencil />Rename category</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => edit({ type: 'remove', name })}><Trash2 />Remove category</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
    {open && <div className="category-children">{count ? children :
      <button type="button" className="category-empty" onClick={start}>Start a chat</button>}</div>}
  </section>
}

export function CategoryDialog({ action, done }: { action: CategoryAction; done: (changed?: boolean) => void }) {
  const desk = useDesk()
  const choices = categoryNames(desk)
  const previous = 'name' in action ? action.name : ''
  const [badge,style]=useState(useLook.getState().badges['folder:'+previous]||'')
  const [name, setName] = useState(previous)
  const [instructions,setInstructions] = useState(desk.notes['p:'+previous]||'')
  const [target, setTarget] = useState('folder:' + (action.type === 'move' ? desk.folders[action.id] || '' : ''))
  const moving = action.type === 'move'
  const removing = action.type === 'remove'
  const needsName = !removing && (!moving || target === 'create')
  const duplicate = choices.some(v => v !== previous && v.toLowerCase() === name.trim().toLowerCase())
  const invalid = needsName && (!name.trim() || duplicate)
  const heading = { create: 'New category', rename: 'Rename category', remove: 'Remove category', move: 'Move chat', instructions:'Category instructions' }[action.type]
  const editing = action.type==='instructions'
  function submit() {
    if (invalid) return
    const value = name.trim()
    if (editing) {
      saveDesk({notes:{...useDesk.getState().notes,['p:'+previous]:instructions.trim()}})
    } else if (action.type === 'move') {
      assignCategory(action.id, needsName ? value : target.slice(7))
    } else {
      const next = removing ? '' : value
      if (!editCategory(previous, next)) return
      if(action.type==='create' && instructions.trim()) saveDesk({notes:{...useDesk.getState().notes,['p:'+next]:instructions.trim()}})
      const store = useStore.getState()
      if (previous && store.pendingCategory === previous) useStore.setState({ pendingCategory: next })
    }
    if(!moving){
      const badges={...useLook.getState().badges}
      delete badges['folder:'+previous]
      if(!removing&&badge)badges['folder:'+value]=badge
      setLook({badges})
    }
    done(true)
  }
  return <Dialog open onOpenChange={open => { if (!open) done() }}>
    <DialogContent className="max-w-[420px]">
      <DialogTitle>{heading}</DialogTitle>
      <DialogDescription className="break-words">{editing
        ? 'Guide future replies in every chat in “'+previous+'”. Leave blank to clear.'
        : removing ? 'Remove “' + previous + '” and its instructions and unsent category draft? Saved chats stay in Pinned or Recent.'
        : moving ? 'The destination’s instructions will apply to future messages.' : 'Group related chats in your sidebar. Each chat keeps its own conversation.'}</DialogDescription>
      <form className="grid gap-4" onSubmit={event => { event.preventDefault(); submit() }}>
        {moving && <select aria-label="Destination category" className="w-full min-w-0 rounded-lg border bg-background p-2 text-sm"
          value={target}
          onChange={e => setTarget(e.target.value)}>
          <option value="folder:">No category</option>
          {choices.map(v => <option key={v} value={'folder:' + v}>{v}</option>)}
          <option value="create">+ New category</option>
        </select>}
        {needsName && !editing && <Input autoFocus aria-label="Category name" placeholder="Category name" maxLength={50}
          value={name} onChange={e => setName(e.target.value)} />}
        {!moving&&!removing&&<div className="flex flex-wrap items-center gap-2">
          <select className="rounded-lg border bg-background p-2 text-sm" aria-label="Category icon" value={badge[0]||''} onChange={e=>style(e.target.value?e.target.value+(badge.slice(1)||'#f28d60'):'')}>
          <option value="">Folder</option>{['★','●','◆','▲','♥','✦','✎'].map(x=><option key={x}>{x}</option>)}</select>
          <input type="color" aria-label="Category color" value={badge.slice(1)||'#f28d60'} onChange={e=>style((badge[0]||'●')+e.target.value)}/>
          </div>}
        {needsName && duplicate && <p role="alert" className="text-sm text-destructive">This category already exists.</p>}
        {(editing||action.type==='create') && <label className="grid gap-2 text-sm">
          Instructions{!editing&&' (optional)'}
          <textarea autoFocus={editing} aria-label="Category instructions" maxLength={1800} rows={editing?6:3}
            className="w-full resize-y rounded-xl border bg-background p-3 text-sm"
            placeholder="Use concise bullet points and include one example."
            value={instructions} onChange={e=>setInstructions(e.target.value)}/>
          <span className="text-right text-xs text-muted-foreground">{instructions.length} / 1800</span>
        </label>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => done()}>Cancel</Button>
          <Button type="submit" disabled={invalid} variant={removing ? 'destructive' : 'default'}>
            {{ create: 'Create', rename: 'Save', remove: 'Remove category', move: 'Move', instructions:'Save' }[action.type]}
          </Button>
        </div>
      </form>
    </DialogContent>
  </Dialog>
}
