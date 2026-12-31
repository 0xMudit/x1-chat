// @vitest-environment jsdom
import React, { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { SettingsPage } from './SettingsPage'
import { useStore } from '@/store'
import { useDesk } from '@/lib/workspace'

const original = useStore.getState()
const originalDesk = useDesk.getState()
let host: HTMLDivElement
let root: Root
const back = vi.fn()
const click = (name: string) => {
  const choice = Array.from(host.querySelectorAll('button')).find(button => button.textContent?.trim() === name)
  if (!choice) throw Error('Missing button ' + name)
  act(() => choice.click())
}

beforeEach(() => {
  vi.stubGlobal('React', React)
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{}')))
  Object.defineProperty(HTMLElement.prototype, 'scrollTo', { value: vi.fn(), configurable: true })
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  act(() => root.render(createElement(SettingsPage, { onBack: back })))
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
  Reflect.deleteProperty(HTMLElement.prototype, 'scrollTo')
  useDesk.setState(originalDesk, true)
  useStore.setState(original, true)
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

it('navigates through dedicated settings sections without a modal', () => {
  expect(host.querySelector('[role="dialog"]')).toBeNull()
  for (const section of ['Chat', 'Local model', 'Yuri', 'Updates', 'Skills', 'API models', 'Privacy', 'Appearance']) {
    click(section)
    expect(host.querySelector('main h2')?.textContent).toBe(section)
    expect(host.querySelector('nav [aria-current="page"]')?.textContent).toBe(section)
  }
  click('Back to chat')
  expect(back).toHaveBeenCalledOnce()
})

it('opens the requested settings section and lets users remove an individual memory', () => {
  act(() => {
    useDesk.setState({ memories: [{ key:'Name', text:'Call me Mira', chat:'a' }] })
    root.render(createElement(SettingsPage, { key:'memory', start:'Chat', onBack:back }))
  })
  expect(host.querySelector('main h2')?.textContent).toBe('Chat')
  expect(host.querySelector('summary')?.textContent).toContain('1 of 24')
  act(() => host.querySelector<HTMLButtonElement>('[aria-label="Forget memory 1"]')!.click())
  expect(useDesk.getState().memories).toEqual([])
  expect(host.querySelector('summary')).toBeNull()
  act(() => root.render(createElement(SettingsPage, { key:'plugins', start:'Connections', onBack:back })))
  expect(host.querySelector('main h2')?.textContent).toBe('Connections')
})

it('keeps the sidebar preference when restoring chat defaults', () => {
  act(() => useStore.setState({ settings: { ...original.settings, system: 'Custom', sidebarCollapsed: true } }))
  click('Chat')
  click('Reset chat defaults')
  expect(useStore.getState().settings).toMatchObject({ system: '', sidebarCollapsed: true })
})

it('does not change the persisted engine mode before a successful apply', () => {
  click('Local model')
  const mode = host.querySelector<HTMLSelectElement>('[aria-label="CPU mode"]')!
  act(() => {
    mode.value = 'Quiet'
    mode.dispatchEvent(new Event('change', { bubbles: true }))
  })
  expect(useDesk.getState().mode).toBe(originalDesk.mode)
  click('Apply changes')
  expect(useDesk.getState().mode).toBe(originalDesk.mode)
  expect(host.querySelector('[role="status"]')?.textContent).toContain('Windows')
})
