import { describe, it, expect, afterEach } from 'vitest'
import { getCpuThreads, maxPerformanceEnabled, maxPerformanceOptions } from '@/lib/performance'

afterEach(() => {
  delete process.env.X1_MAX_PERFORMANCE
})

describe('max performance options', () => {
  it('reports at least one CPU thread', () => {
    expect(getCpuThreads()).toBeGreaterThanOrEqual(1)
  })

  it('uses every logical CPU thread and a larger batch by default', () => {
    expect(maxPerformanceEnabled()).toBe(true)
    expect(maxPerformanceOptions()).toEqual({
      num_thread: getCpuThreads(),
      num_batch: 1024,
    })
  })

  it('can be turned off with X1_MAX_PERFORMANCE=0', () => {
    process.env.X1_MAX_PERFORMANCE = '0'
    expect(maxPerformanceEnabled()).toBe(false)
    expect(maxPerformanceOptions()).toEqual({})
  })
})
