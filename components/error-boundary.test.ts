// @vitest-environment jsdom
import React, { act, createElement, useLayoutEffect } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { ErrorBoundary } from './ErrorBoundary'

let root: Root
let host: HTMLDivElement
const failure = new Error('Synthetic screen failure')

beforeEach(() => {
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

  const retry = host.querySelector<HTMLButtonElement>('[role="alert"] button')!
  expect(retry.textContent).toBe('Try again')
  expect(document.activeElement).toBe(retry)
  expect(onError.mock.calls[0][0]).toBe(failure)
  expect(onError.mock.calls[0][1]).toContain('TemporaryFailure')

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
