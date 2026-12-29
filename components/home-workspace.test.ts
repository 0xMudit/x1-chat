// @vitest-environment jsdom
import React, { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { HomeWorkspace } from './HomeWorkspace'
import { TemporaryChat } from './TemporaryChat'
import { draft, useDesk } from '@/lib/workspace'
import { useStore } from '@/store'

let root: Root
let host: HTMLDivElement
const original = useStore.getState()
const originalDesk = useDesk.getState()

beforeEach(() => {
  vi.stubGlobal('React', React)
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
  useStore.setState(original, true)
  useDesk.setState(originalDesk, true)
  vi.unstubAllGlobals()
})

it('shows the current memory state and keeps private and category headings distinct', () => {
  const onMemory = vi.fn()
  useDesk.setState({ memoryOn: true })
  act(() => root.render(createElement(HomeWorkspace, { onMemory }, null)))
  const memory = () => host.querySelector<HTMLButtonElement>('[title="Manage local memory"]')
  const heading = () => host.querySelector('h1')!.textContent
  expect(heading()).toBe('What’s on your mind?')
  expect(host.querySelector('svg.home-emblem')?.getAttribute('aria-hidden')).toBe('true')
  expect(memory()?.textContent).toBe('Memory on')
  act(() => memory()!.click())
  expect(onMemory).toHaveBeenCalledOnce()
  act(() => useDesk.setState({ memoryOn: false }))
  expect(memory()?.textContent).toBe('Memory off')
  act(() => useStore.setState({ pendingCategory: 'Study' }))
  expect(heading()).toBe('Study')
  act(() => useStore.setState({ activeId: 'temp-test' }))
  expect(heading()).toBe('Temporary chat')
  expect(memory()).toBeNull()
})

it('offers eight editable prompts across the two sets of quick starts', () => {
  const prompts = new Set<string>()
  const collect = (event: Event) => prompts.add((event as CustomEvent<string>).detail)
  window.addEventListener('x1-compose', collect)
  try {
    act(() => root.render(createElement(HomeWorkspace, null, null)))
    for (let i = 0; i < 2; i++) {
      const cards = host.querySelectorAll<HTMLButtonElement>('.quick-card')
      expect(cards.length).toBe(4)
      cards.forEach(card => card.click())
      act(() => host.querySelector<HTMLButtonElement>('[aria-label="Shuffle quick starts"]')!.click())
    }
    expect(prompts.size).toBe(8)
    expect(host.textContent).toContain('Explore an idea')
  } finally {
    window.removeEventListener('x1-compose', collect)
  }
})

it('keeps temporary messages and drafts out of saved chats and blocks switching mid-reply', () => {
  const saved = { id: 'saved', title: 'Saved chat', messages: [], createdAt: 1, pinned: false }
  useStore.setState({ chats: [saved], activeId: saved.id })
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  act(() => root.render(createElement(TemporaryChat)))
  const toggle = host.querySelector<HTMLButtonElement>('[role="switch"]')!
  act(() => toggle.click())
  const id = useStore.getState().activeId!
  expect(id).toMatch(/^temp-/)
  expect(toggle.getAttribute('aria-checked')).toBe('true')
  draft(id, 'Private draft')
  expect(useDesk.getState().drafts[id]).toBeUndefined()
  act(() => {
    useStore.getState().pushMessage(id, { role: 'user', content: 'Temporary question' })
    useStore.getState().setGenerating(true)
  })
  expect(toggle.disabled).toBe(true)
  act(() => useStore.getState().setGenerating(false))
  act(() => toggle.click())
  expect(useStore.getState().chats).toEqual([saved])
  expect(useStore.getState().activeId).toBeNull()
  expect(fetch).not.toHaveBeenCalled()
})
