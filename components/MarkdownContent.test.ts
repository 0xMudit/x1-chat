// @vitest-environment jsdom
import React, { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { MarkdownContent } from './MarkdownContent'

it('marks only overflowing code blocks and updates on resize and replacement', () => {
  vi.stubGlobal('React', React)
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  let resize: () => void = () => {}
  const observe = vi.fn()
  const disconnect = vi.fn()
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback: () => void) { resize = callback }
    observe = observe
    disconnect = disconnect
  })

  const host = document.createElement('div')
  const root = createRoot(host)
  try {
    const content = ['~~~ts', 'const message = "a long line"', '~~~', '', '~~~', 'ok', '~~~'].join('\n')
    act(() => root.render(createElement(MarkdownContent, { content, streaming: true })))
    const [long, short] = host.querySelectorAll('pre')
    expect(observe).toHaveBeenCalledWith(long)
    expect(observe).toHaveBeenCalledWith(short)
    let width = 120
    Object.defineProperties(long, { clientWidth: { get: () => width }, scrollWidth: { value: 200 } })
    Object.defineProperties(short, { clientWidth: { value: 120 }, scrollWidth: { value: 120 } })
    resize()

    const hints = () => host.querySelectorAll('.code-scroll-hint:not([hidden])')
    expect(hints()).toHaveLength(1)
    expect(long.parentElement?.contains(hints()[0])).toBe(true)
    expect(long.tabIndex).toBe(0)
    expect(long.textContent?.trim()).toBe('const message = "a long line"')
    expect(short.hasAttribute('tabindex')).toBe(false)

    width = 200
    resize()
    expect(hints()).toHaveLength(0)
    expect(long.hasAttribute('tabindex')).toBe(false)

    act(() => root.render(createElement(MarkdownContent, { content: 'Only `inline` code' })))
    expect(disconnect).toHaveBeenCalledOnce()
    expect(host.querySelector('.code-scroll-hint')).toBeNull()
  } finally {
    act(() => root.unmount())
    vi.unstubAllGlobals()
  }
})
