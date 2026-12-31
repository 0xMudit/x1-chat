// @vitest-environment jsdom
import React, { act, createElement, useLayoutEffect } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { AppErrorBoundary, ErrorBoundary } from './ErrorBoundary'
import { ACTIVE_CHAT_KEY, clearConversationFailure, isConversationBlocked, RECOVERY_KEY } from '@/lib/recovery'
import { useStore } from '@/store'

let root: Root
let host: HTMLDivElement
const originalStore = useStore.getState()
let failure: Error

function makeStorage(initial: Record<string, string> = {}) {
  const data = new Map<string, string>(Object.entries(initial))
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value) },
    removeItem: (key: string) => { data.delete(key) },
  }
}

beforeEach(() => {
  // React attaches a component stack to the original error. Keep each test independent.
  failure = new Error('Synthetic screen failure')
  vi.stubGlobal('React', React)
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('localStorage', makeStorage())
  vi.spyOn(console, 'error').mockImplementation(() => {})
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
  window.history.replaceState(null, '', '/')
  clearConversationFailure('chat-bad')
  clearConversationFailure('chat-temp-err')
  clearConversationFailure('temp-chat-1')
  useStore.setState(originalStore, true)
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function BrokenScreen(): never {
  throw failure
}

it('reports the original error and stack, then mounts a fresh screen on retry', () => {
  let mounts = 0
  function TemporaryFailure() {
    useLayoutEffect(() => {
      if (++mounts === 1) throw failure
    }, [])
    return createElement('p', null, 'Screen ready')
  }

  const onError = vi.fn()
  const props = { onError, children: createElement(TemporaryFailure) }
  act(() => root.render(createElement(ErrorBoundary, props)))

  const buttons = Array.from(host.querySelectorAll<HTMLButtonElement>('[role="alert"] button'))
  expect(buttons.map(b => b.textContent)).toEqual(['Try again', 'Back to home'])
  const retry = buttons[0]
  expect(document.activeElement).toBe(retry)
  expect(onError.mock.calls[0][0]).toBe(failure)
  expect(onError.mock.calls[0][1]).toContain('TemporaryFailure')
  expect(host.textContent).not.toContain('Synthetic screen failure')

  act(() => retry.click())
  expect(mounts).toBe(2)
  expect(host.textContent).toBe('Screen ready')
  expect(host.querySelector('[role="alert"]')).toBeNull()
})

it('keeps a focused retry button when the child still throws during render', () => {
  const onError = vi.fn()
  const props = { onError, children: createElement(BrokenScreen) }
  act(() => root.render(createElement(ErrorBoundary, props)))
  act(() => host.querySelector('button')!.click())
  expect(onError).toHaveBeenCalledTimes(2)
  expect(onError).toHaveBeenLastCalledWith(failure, expect.stringContaining('BrokenScreen'))
  expect(document.activeElement).toBe(host.querySelector('[role="alert"] button'))
})

it('announces and focuses a custom fallback without replacing its content', () => {
  const fallback = createElement('p', null, 'Custom recovery')
  const props = { fallback, children: createElement(BrokenScreen) }
  act(() => root.render(createElement(ErrorBoundary, props)))
  const alert = host.querySelector('[role="alert"]')
  expect(alert?.textContent).toBe('Custom recovery')
  expect(document.activeElement).toBe(alert)
  expect(host.querySelector('button')).toBeNull()
})

it('offers a safe home action that clears active storage and settings hash without deleting chats', () => {
  const saved = { id: 'chat-bad', title: 'Private title', pinned: false, createdAt: 1, messages: [{ role: 'user' as const, content: 'SECRET' }] }
  localStorage.setItem(ACTIVE_CHAT_KEY, 'chat-bad')
  window.history.replaceState(null, '', '/#settings')
  useStore.setState({ chats: [saved], activeId: 'chat-bad' })

  const onHome = vi.fn(() => {
    useStore.setState({ activeId: null })
  })
  const props = {
    conversationId: 'chat-bad',
    resetKey: 'chat-bad',
    onHome,
    children: createElement(BrokenScreen),
  }
  act(() => root.render(createElement(ErrorBoundary, props)))

  expect(host.textContent).not.toContain('Private title')
  expect(host.textContent).not.toContain('SECRET')
  expect(host.textContent).not.toContain('Synthetic screen failure')

  const buttons = Array.from(host.querySelectorAll<HTMLButtonElement>('[role="alert"] button'))
  expect(buttons.map(b => b.textContent)).toEqual(['Try again', 'Back to home'])

  act(() => buttons[1].click())
  expect(onHome).toHaveBeenCalledOnce()
  expect(localStorage.getItem(ACTIVE_CHAT_KEY)).toBeNull()
  expect(useStore.getState().activeId).toBeNull()
  expect(useStore.getState().chats).toEqual([saved])
})

it('clears the settings hash when Back to home is clicked without onHome', () => {
  window.history.replaceState(null, '', '/#settings')
  localStorage.setItem(ACTIVE_CHAT_KEY, 'chat-bad')
  const props = { children: createElement(BrokenScreen) }
  act(() => root.render(createElement(ErrorBoundary, props)))

  const homeBtn = Array.from(host.querySelectorAll<HTMLButtonElement>('button')).find(b => b.textContent === 'Back to home')!
  act(() => homeBtn.click())
  expect(window.location.hash).toBe('')
  expect(localStorage.getItem(ACTIVE_CHAT_KEY)).toBeNull()
})

it('blocks repeated failures on a conversation, focuses Back to home, and recovers when switching chats', () => {
  localStorage.setItem(ACTIVE_CHAT_KEY, 'chat-bad')
  const onHome = vi.fn()

  function FlakyChat({ id }: { id: string }) {
    if (id === 'chat-bad') throw failure
    return createElement('p', null, 'Healthy chat')
  }

  const badProps = {
    conversationId: 'chat-bad',
    resetKey: 'chat-bad',
    onHome,
    children: createElement(FlakyChat, { id: 'chat-bad' }),
  }
  act(() => root.render(createElement(ErrorBoundary, badProps)))

  // First failure keeps retry available and focused.
  const firstButtons = Array.from(host.querySelectorAll<HTMLButtonElement>('[role="alert"] button'))
  expect(firstButtons.map(b => b.textContent)).toEqual(['Try again', 'Back to home'])
  expect(isConversationBlocked('chat-bad')).toBe(false)

  // Second failure blocks automatic reopen and guides user straight to home.
  act(() => firstButtons[0].click())
  expect(isConversationBlocked('chat-bad')).toBe(true)
  expect(localStorage.getItem(ACTIVE_CHAT_KEY)).toBeNull()
  const blockedButtons = Array.from(host.querySelectorAll<HTMLButtonElement>('[role="alert"] button'))
  expect(blockedButtons.map(b => b.textContent)).toEqual(['Back to home'])
  expect(document.activeElement).toBe(blockedButtons[0])
  expect(host.textContent).toContain('will not reopen automatically')

  // Switching to a healthy conversation clears the error state cleanly.
  const okProps = {
    conversationId: 'chat-ok',
    resetKey: 'chat-ok',
    onHome,
    children: createElement(FlakyChat, { id: 'chat-ok' }),
  }
  act(() => root.render(createElement(ErrorBoundary, okProps)))
  expect(host.textContent).toBe('Healthy chat')
  expect(host.querySelector('[role="alert"]')).toBeNull()
})

it('clears a prior failure after a healthy conversation stays mounted', () => {
  vi.useFakeTimers()
  let shouldThrow = true
  function RecoveringChat() {
    if (shouldThrow) throw failure
    return createElement('p', null, 'Recovered')
  }

  const props = {
    conversationId: 'chat-temp-err',
    resetKey: 'chat-temp-err',
    children: createElement(RecoveringChat),
  }
  act(() => root.render(createElement(ErrorBoundary, props)))
  expect(JSON.parse(localStorage.getItem(RECOVERY_KEY) || '{}')['chat-temp-err']?.count).toBe(1)

  shouldThrow = false
  act(() => host.querySelector<HTMLButtonElement>('button')!.click())
  expect(host.textContent).toBe('Recovered')
  act(() => { vi.advanceTimersByTime(1000) })
  expect(localStorage.getItem(RECOVERY_KEY)).toBeNull()
})

it('AppErrorBoundary returns safely to home and preserves saved chats', () => {
  const saved = { id: 'chat-bad', title: 'Saved chat', pinned: false, createdAt: 1, messages: [{ role: 'user' as const, content: 'Hello' }] }
  localStorage.setItem(ACTIVE_CHAT_KEY, 'chat-bad')
  window.history.replaceState(null, '', '/#settings')
  useStore.setState({ chats: [saved], activeId: 'chat-bad' })

  function ActiveChatView() {
    const activeId = useStore(s => s.activeId)
    if (activeId === 'chat-bad') throw failure
    return createElement('p', null, 'Home ready')
  }

  act(() => root.render(createElement(AppErrorBoundary, null, createElement(ActiveChatView))))
  const homeBtn = Array.from(host.querySelectorAll<HTMLButtonElement>('[role="alert"] button'))
    .find(b => b.textContent === 'Back to home')!
  act(() => homeBtn.click())

  expect(useStore.getState().activeId).toBeNull()
  expect(useStore.getState().chats).toEqual([saved])
  expect(localStorage.getItem(ACTIVE_CHAT_KEY)).toBeNull()
  expect(window.location.hash).toBe('')
  expect(host.textContent).toBe('Home ready')
})

it('does not let AppErrorBoundary clear a blocked chat while the inner boundary shows the error', () => {
  vi.useFakeTimers()
  localStorage.setItem(ACTIVE_CHAT_KEY, 'chat-bad')
  useStore.setState({ activeId: 'chat-bad' })

  const innerProps = {
    conversationId: 'chat-bad',
    resetKey: 'chat-bad',
    children: createElement(BrokenScreen),
  }
  act(() => {
    root.render(createElement(AppErrorBoundary, null, createElement(ErrorBoundary, innerProps)))
  })

  // Trigger repeat failure on the inner boundary.
  act(() => host.querySelector<HTMLButtonElement>('[role="alert"] button')!.click())
  expect(isConversationBlocked('chat-bad')).toBe(true)
  expect(JSON.parse(localStorage.getItem(RECOVERY_KEY) || '{}')['chat-bad']?.count).toBe(2)

  // AppErrorBoundary stays error-free, so its timer must NOT erase the block.
  act(() => { vi.advanceTimersByTime(2000) })
  expect(isConversationBlocked('chat-bad')).toBe(true)
  expect(JSON.parse(localStorage.getItem(RECOVERY_KEY) || '{}')['chat-bad']?.count).toBe(2)
  expect(host.textContent).toContain('will not reopen automatically')
})
