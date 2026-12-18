import { describe, it, expect } from 'vitest'
import { getCanonicalSystemPrompt, getPromptCacheStats } from '@/lib/prompt-cache'

describe('getCanonicalSystemPrompt', () => {
  it('returns a miss the first time and a hit the next time', () => {
    const first = getCanonicalSystemPrompt('model-a', '  be brief  ')
    expect(first).toEqual({ text: 'be brief', hit: false })
    const second = getCanonicalSystemPrompt('model-a', 'be brief')
    expect(second).toEqual({ text: 'be brief', hit: true })
  })

  it('does not collide between models', () => {
    getCanonicalSystemPrompt('model-a', 'shared text')
    const other = getCanonicalSystemPrompt('model-b', 'shared text')
    expect(other.hit).toBe(false)
  })

  it('handles an empty system prompt without a cache hit', () => {
    expect(getCanonicalSystemPrompt('model-a', '   ')).toEqual({ text: '', hit: false })
  })

  it('evicts old entries past the max size', () => {
    getCanonicalSystemPrompt('lru-model', 'oldest')
    for (let i = 0; i < 200; i++) getCanonicalSystemPrompt('lru-model', `prompt ${i}`)
    expect(getCanonicalSystemPrompt('lru-model', 'oldest').hit).toBe(false)
  })

  it('tracks cache stats', () => {
    getCanonicalSystemPrompt('stats-model', 'hello')
    getCanonicalSystemPrompt('stats-model', 'hello')
    const stats = getPromptCacheStats()
    expect(stats.hits).toBeGreaterThan(0)
    expect(stats.misses).toBeGreaterThan(0)
    expect(stats.size).toBeGreaterThan(0)
  })
})
