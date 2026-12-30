// @vitest-environment jsdom
import React, { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useStore } from '@/store'
import { TooltipProvider } from './ui/tooltip'
import { ErrorBoundary } from './ErrorBoundary'

const imageState = vi.hoisted(() => ({ throwOnSrc: '' }))

vi.mock('next/image', () => ({
  default: (props: React.ImgHTMLAttributes<HTMLImageElement>) => {
    if (imageState.throwOnSrc && String(props.src).includes(imageState.throwOnSrc)) {
      throw new Error('Simulated preview crash')
    }
    return createElement('img', {
      src: props.src,
      alt: props.alt,
      className: props.className,
      onError: props.onError,
    })
  },
}))

import { MessageList } from './MessageList'

const VALID_PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII='
const SECRET_BROKEN = 'data:image/png;base64,PRIVATE_BROKEN_PAYLOAD'

let root: Root
let host: HTMLDivElement
let initialStore: ReturnType<typeof useStore.getState>

beforeEach(() => {
  imageState.throwOnSrc = ''
  initialStore = useStore.getState()
  vi.stubGlobal('React', React)
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.spyOn(console, 'error').mockImplementation(() => {})
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
  useStore.setState(initialStore, true)
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function previewFallbackCount() {
  return Array.from(host.querySelectorAll('[role="status"]'))
    .filter(el => el.textContent?.includes('Preview unavailable'))
    .length
}

it('isolates a broken thumbnail without leaking data and keeps copying the reply working', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined)
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })

  useStore.setState({
    activeId: 'chat-1',
    replies: {},
    chats: [{
      id: 'chat-1',
      title: 'Synthetic',
      pinned: false,
      createdAt: 1,
      messages: [
        { role: 'user', content: 'Check this image', images: [SECRET_BROKEN] },
        { role: 'assistant', content: 'Here is the verified reply text.' },
      ],
    }],
  })

  act(() => {
    root.render(createElement('main', null, createElement(TooltipProvider, null, createElement(MessageList, { onRegenerate: vi.fn() }))))
  })

  const img = host.querySelector('img')!
  expect(img).not.toBeNull()
  act(() => { img.dispatchEvent(new Event('error')) })

  expect(host.querySelector('img')).toBeNull()
  expect(previewFallbackCount()).toBe(1)
  expect(host.textContent).not.toContain('PRIVATE_BROKEN_PAYLOAD')
  expect(host.textContent).toContain('Check this image')
  expect(host.textContent).toContain('Here is the verified reply text.')

  const copyBtn = host.querySelector<HTMLButtonElement>('[aria-label="Copy reply"]')!
  await act(async () => { copyBtn.click() })
  expect(writeText).toHaveBeenCalledWith('Here is the verified reply text.')
})

it('keeps valid sibling previews when empty, malformed, and failing entries appear in the same message', () => {
  useStore.setState({
    activeId: 'chat-2',
    replies: {},
    chats: [{
      id: 'chat-2',
      title: 'Boundary',
      pinned: false,
      createdAt: 1,
      messages: [
        { role: 'user', content: 'Multiple images', images: [VALID_PNG, '', 'data:image/svg+xml;base64,PHN2Zz4=', SECRET_BROKEN] },
        { role: 'assistant', content: 'Reply stays readable.' },
      ],
    }],
  })

  act(() => {
    root.render(createElement('main', null, createElement(TooltipProvider, null, createElement(MessageList, { onRegenerate: vi.fn() }))))
  })

  // Empty and disallowed data URLs fall back immediately while valid and broken images render.
  expect(host.querySelectorAll('img')).toHaveLength(2)
  expect(previewFallbackCount()).toBe(2)

  // Trigger decode error on the broken entry only.
  const imgs = host.querySelectorAll('img')
  act(() => { imgs[1].dispatchEvent(new Event('error')) })

  expect(host.querySelectorAll('img')).toHaveLength(1)
  expect(host.querySelector('img')?.getAttribute('src')).toBe(VALID_PNG)
  expect(previewFallbackCount()).toBe(3)
  expect(host.textContent).not.toContain('PRIVATE_BROKEN_PAYLOAD')
})

it('resets failed preview and ErrorBoundary states when a valid image replaces index 0', () => {
  imageState.throwOnSrc = 'CRASH_ME'
  useStore.setState({
    activeId: 'chat-broken',
    replies: {},
    chats: [
      {
        id: 'chat-broken',
        title: 'Broken',
        pinned: false,
        createdAt: 1,
        messages: [{ role: 'user', content: 'First', images: [SECRET_BROKEN, 'data:image/png;base64,CRASH_ME'] }],
      },
      {
        id: 'chat-valid',
        title: 'Valid',
        pinned: false,
        createdAt: 2,
        messages: [{ role: 'user', content: 'Second', images: [VALID_PNG, VALID_PNG] }],
      },
    ],
  })

  act(() => {
    root.render(createElement('main', null, createElement(TooltipProvider, null, createElement(MessageList, { onRegenerate: vi.fn() }))))
  })
  act(() => { host.querySelector('img')?.dispatchEvent(new Event('error')) })
  expect(previewFallbackCount()).toBe(2)

  // Switching chats reuses index keys 0 and 1; valid images must render again.
  act(() => { useStore.setState({ activeId: 'chat-valid' }) })
  expect(previewFallbackCount()).toBe(0)
  expect(host.querySelectorAll('img')).toHaveLength(2)
  expect(host.querySelectorAll('img')[0].getAttribute('src')).toBe(VALID_PNG)
  expect(host.querySelectorAll('img')[1].getAttribute('src')).toBe(VALID_PNG)
})

it('catches a preview render throw without stealing focus or breaking copy', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined)
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
  imageState.throwOnSrc = 'CRASH_ME'

  const outside = document.createElement('button')
  document.body.append(outside)
  outside.focus()

  useStore.setState({
    activeId: 'chat-3',
    replies: {},
    chats: [{
      id: 'chat-3',
      title: 'Render crash',
      pinned: false,
      createdAt: 1,
      messages: [
        { role: 'user', content: 'Message text', images: [VALID_PNG, 'data:image/png;base64,CRASH_ME'] },
        { role: 'assistant', content: 'Assistant answer survives.' },
      ],
    }],
  })

  try {
    act(() => {
      root.render(createElement(TooltipProvider, null, createElement(MessageList, { onRegenerate: vi.fn() })))
    })

    expect(host.querySelectorAll('img')).toHaveLength(1)
    expect(host.querySelector('img')?.getAttribute('src')).toBe(VALID_PNG)
    expect(host.textContent).toContain('Preview unavailable')
    expect(host.textContent).not.toContain('CRASH_ME')
    expect(host.textContent).not.toContain('Simulated preview crash')
    expect(document.activeElement).toBe(outside)

    const copyBtn = host.querySelector<HTMLButtonElement>('[aria-label="Copy reply"]')!
    await act(async () => { copyBtn.click() })
    expect(writeText).toHaveBeenCalledWith('Assistant answer survives.')
  } finally {
    outside.remove()
  }
})

it('supports focusOnError=false directly on ErrorBoundary', () => {
  const outside = document.createElement('button')
  document.body.append(outside)
  outside.focus()
  function Boom(): never { throw new Error('boom') }
  try {
    const props = { focusOnError: false, fallback: createElement('p', null, 'Safe fallback'), children: createElement(Boom) }
    act(() => {
      root.render(createElement(ErrorBoundary, props))
    })
    expect(host.textContent).toBe('Safe fallback')
    expect(document.activeElement).toBe(outside)
  } finally {
    outside.remove()
  }
})

it('only mounts the latest page of a long conversation and jumps to an absolute bookmark', () => {
  const messages = Array.from({length: 10000}, (_, i) => ({role:'user' as const, content:'Row ' + i}))
  useStore.setState({
    activeId:'long', replies:{},
    chats:[{id:'long',title:'Synthetic',createdAt:1,pinned:false,messages}],
  })
  act(() => root.render(createElement(TooltipProvider, null, createElement(MessageList, {onRegenerate:vi.fn()}))))
  expect(host.querySelectorAll('article')).toHaveLength(60)
  expect(host.querySelector('article:last-of-type')?.textContent).toBe('Row 9999')
  const scroll = vi.fn()
  const oldScroll = HTMLElement.prototype.scrollIntoView
  const oldAnimate = HTMLElement.prototype.animate
  try {
    HTMLElement.prototype.scrollIntoView = scroll
    HTMLElement.prototype.animate = vi.fn()
    act(() => { window.dispatchEvent(new CustomEvent('x1-reveal-message',{detail:107})) })
    expect(scroll).toHaveBeenCalledOnce()
    expect(host.querySelectorAll('article')[30].textContent).toBe('Row 107')
    expect(host.querySelectorAll('article')).toHaveLength(60)
    expect(host.textContent).not.toContain('Row 9999')
  } finally {
    HTMLElement.prototype.scrollIntoView = oldScroll
    HTMLElement.prototype.animate = oldAnimate
  }
})
