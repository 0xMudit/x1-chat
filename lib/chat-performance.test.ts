import { expect, it, vi } from 'vitest'
import { messageWindow, pageSize } from './message-window'
import { streamUpdates } from './replies'
import { buildContextWindow } from './context'

it('bounds a 10,000-message thread and preserves the absolute index for jumps', () => {
  for (const count of [0, 1, 59, 60, 61, 10000]) {
    const tail = messageWindow(count, null)
    expect(tail.end).toBe(count)
    expect(tail.end - tail.first).toBeLessThanOrEqual(pageSize)
    for (const i of [0, 1, 30, 5000, count - 1].filter(n => n >= 0 && n < count)) {
      const { first, end } = messageWindow(count, i - pageSize / 2)
      expect(first).toBeGreaterThanOrEqual(0)
      expect(first).toBeLessThanOrEqual(i)
      expect(end).toBeGreaterThan(i)
      expect(end - first).toBeLessThanOrEqual(pageSize)
    }
  }
})

it('stops reading history once the context budget is filled', () => {
  const result = buildContextWindow([
    {role:'user', get content():string { throw new Error('Scanned beyond budget') }},
    {role:'assistant',content:'too long to fit'},
    {role:'system',content:'skip'},
    {role:'user',content:'last'}
  ], {ctx:1, reserve:0})
  expect(result).toEqual([{role:'user',content:'last'}])
})

it('shows the first token immediately, coalesces bursts and cancels stale writes', () => {
  vi.useFakeTimers()
  try {
    const write = vi.fn()
    const output = streamUpdates(write)
    output.push('')
    output.push('a')
    output.push('ab')
    output.push('abc')
    expect(write.mock.calls).toEqual([['a']])
    vi.advanceTimersByTime(49)
    expect(write.mock.calls).toEqual([['a'], ['abc']])
    output.push('abcd')
    output.cancel()
    vi.runAllTimers()
    expect(write).toHaveBeenCalledTimes(2)
  } finally {
    vi.useRealTimers()
  }
})
