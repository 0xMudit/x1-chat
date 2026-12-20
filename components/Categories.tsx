'use client'

import { useState, type ReactNode } from 'react'
import { ChevronDown, ChevronRight, Folder, FolderOpen, MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react'
import { useStore } from '@/store'
import { assignCategory, categoryNames, editCategory, toggleGroup, useDesk } from '@/lib/workspace'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './ui/dropdown-menu'
import { Button } from './ui/button'
import { Input } from './ui/input'

export type CategoryAction =
  | { type: 'create' }
  | { type: 'move'; id: string }
  | { type: 'rename' | 'remove'; name: string }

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
  const group = 'folder:' + name
  const open = useDesk(d => !d.collapsedGroups.includes(group))
  const generating = useStore(s => s.generating)
  const Icon = open ? FolderOpen : Folder
  return <section className="category">
    <div className="category-head">
      <button type="button" title={name} aria-label={name} aria-expanded={open} onClick={() => toggleGroup(group)}>
        <Icon size={16} /><span className="truncate">{name}</span><small>{count}</small>
      </button>
      <button type="button" aria-label={'New chat in ' + name} title={'New chat in ' + name} disabled={generating} onClick={start}><Plus size={15} /></button>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <button type="button" aria-label={'Options for ' + name} title="Category options" disabled={generating}><MoreHorizontal size={16} /></button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuItem onSelect={() => edit({ type: 'rename', name })}><Pencil />Rename category</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => edit({ type: 'remove', name })}><Trash2 />Remove category</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
    {open && <div className="category-children">{count ? children :
      <button type="button" className="category-empty" disabled={generating} onClick={start}>Start a chat</button>}</div>}
  </section>
}

export function CategoryDialog({ action, done }: { action: CategoryAction; done: (changed?: boolean) => void }) {
  const desk = useDesk()
  const choices = categoryNames(desk)
  const previous = 'name' in action ? action.name : ''
  const [name, setName] = useState(previous)
  const [target, setTarget] = useState('folder:' + (action.type === 'move' ? desk.folders[action.id] || '' : ''))
  const moving = action.type === 'move'
  const removing = action.type === 'remove'
  const needsName = !removing && (!moving || target === 'create')
  const duplicate = choices.some(v => v !== previous && v.toLowerCase() === name.trim().toLowerCase())
  const invalid = needsName && (!name.trim() || duplicate)
  const heading = { create: 'New category', rename: 'Rename category', remove: 'Remove category', move: 'Move chat' }[action.type]
  function submit() {
    if (invalid) return
    const value = name.trim()
    if (action.type === 'move') {
      assignCategory(action.id, needsName ? value : target.slice(7))
    } else {
      const next = removing ? '' : value
      if (!editCategory(previous, next)) return
      const store = useStore.getState()
      if (previous && store.pendingCategory === previous) useStore.setState({ pendingCategory: next })
    }
    done(true)
  }
  return <Dialog open onOpenChange={open => { if (!open) done() }}>
    <DialogContent className="max-w-[420px]">
      <DialogTitle>{heading}</DialogTitle>
      <DialogDescription className="break-words">{removing
        ? 'Remove “' + previous + '” and its project notes and unsent category draft? Saved chats stay in Pinned or Recent.'
        : moving ? 'The destination’s project notes will apply to future messages.' : 'Group related chats in your sidebar. Each chat keeps its own conversation.'}</DialogDescription>
      <form className="grid gap-4" onSubmit={event => { event.preventDefault(); submit() }}>
        {moving && <select aria-label="Destination category" className="w-full min-w-0 rounded-lg border bg-background p-2 text-sm"
          value={target}
          onChange={e => setTarget(e.target.value)}>
          <option value="folder:">No category</option>
          {choices.map(v => <option key={v} value={'folder:' + v}>{v}</option>)}
          <option value="create">+ New category</option>
        </select>}
        {needsName && <Input autoFocus aria-label="Category name" placeholder="Category name" maxLength={50}
          value={name} onChange={e => setName(e.target.value)} />}
        {needsName && duplicate && <p role="alert" className="text-sm text-destructive">This category already exists.</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => done()}>Cancel</Button>
          <Button type="submit" disabled={invalid} variant={removing ? 'destructive' : 'default'}>
            {{ create: 'Create', rename: 'Save', remove: 'Remove category', move: 'Move' }[action.type]}
          </Button>
        </div>
      </form>
    </DialogContent>
  </Dialog>
}
