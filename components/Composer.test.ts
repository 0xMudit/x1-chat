// @vitest-environment jsdom
import { File as NodeFile } from 'node:buffer'
import React, { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { TooltipProvider } from './ui/tooltip'
import { Composer } from './Composer'

it('distinguishes Edit buttons for images with the same name and updates positions after removal', async () => {
  vi.stubGlobal('React', React)
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('FileReader', class {
    result = 'data:image/png;base64,AA=='
    onload?: () => void
    readAsDataURL() { this.onload?.() }
  })
  const host = document.createElement('div')
  const root = createRoot(host)
  try {
    const composer = createElement(Composer, { onSubmit: vi.fn(), onStop: vi.fn() })
    act(() => root.render(createElement(TooltipProvider, null, composer)))
    const input = host.querySelector<HTMLInputElement>('#image-upload')!
    const files = [1, 2].map(() => new File([], 'photo.png', { type: 'image/png' }))
    Object.defineProperty(input, 'files', { value: files })
    await act(async () => { input.dispatchEvent(new Event('change', { bubbles: true })) })

    const labels = () => Array.from(host.querySelectorAll('button'))
      .filter(button => button.textContent === 'Edit')
      .map(button => button.getAttribute('aria-label'))
    expect(labels()).toEqual(['Edit attached image 1 of 2: photo.png', 'Edit attached image 2 of 2: photo.png'])
    act(() => host.querySelector<HTMLButtonElement>('[aria-label="Remove photo.png"]')!.click())
    expect(labels()).toEqual(['Edit attached image 1 of 1: photo.png'])
  } finally {
    act(() => root.unmount())
    vi.unstubAllGlobals()
  }
})

it.each([
  ['café', '5 B'],
  ['a'.repeat(1536), '1.5 KiB'],
])('shows the original document size next to the filename (case %#)', async (text, size) => {
  vi.stubGlobal('React', React)
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const host = document.createElement('div')
  const root = createRoot(host)
  try {
    const composer = createElement(Composer, { onSubmit: vi.fn(), onStop: vi.fn() })
    act(() => root.render(createElement(TooltipProvider, null, composer)))
    const input = host.querySelector<HTMLInputElement>('#image-upload')!
    const file = new NodeFile([text], 'notes.txt')
    Object.defineProperty(input, 'files', { value: [file] })
    await act(async () => { input.dispatchEvent(new Event('change', { bubbles: true })) })

    expect(host.querySelector('summary')?.textContent).toContain(`notes.txt · ${size}`)
  } finally {
    act(() => root.unmount())
    vi.unstubAllGlobals()
  }
})
