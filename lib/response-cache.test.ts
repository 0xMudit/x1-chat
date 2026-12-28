import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import {
  cacheKey, getCachedResponse, setCachedResponse, clearResponseCache, getResponseCacheStats,
} from '@/lib/response-cache'

beforeEach(() => {
  clearResponseCache()
  delete process.env.X1_RESPONSE_CACHE_TTL_MS
})

afterEach(() => {
  delete process.env.X1_RESPONSE_CACHE_TTL_MS
  vi.useRealTimers()
})

describe('response cache', () => {
  it('builds the same key for equal input and a different key when input changes', () => {
    const a = cacheKey('m', [{ role: 'user', content: 'hi' }], { temperature: 0.7 })
    const b = cacheKey('m', [{ role: 'user', content: 'hi' }], { temperature: 0.7 })
    const c = cacheKey('m', [{ role: 'user', content: 'hi' }], { temperature: 0.2 })
    const d = cacheKey('m', [{ role: 'user', content: 'hello' }], { temperature: 0.7 })
    expect(a).toBe(b)
    expect(a).not.toBe(c)
    expect(a).not.toBe(d)
  })

  it('stores, returns, and counts cached replies', () => {
    const key = cacheKey('m', [{ role: 'user', content: 'hi' }], {})
    expect(getCachedResponse(key)).toBeNull()
    setCachedResponse(key, { content: 'hello' })
    expect(getCachedResponse(key)).toEqual({ content: 'hello' })
    expect(getResponseCacheStats()).toEqual({ hits: 1, misses: 1, sets: 1, size: 1 })
  })

  it('expires entries after the TTL', () => {
    vi.useFakeTimers()
    process.env.X1_RESPONSE_CACHE_TTL_MS = '1000'
    const key = cacheKey('m', [{ role: 'user', content: 'hi' }], {})
    setCachedResponse(key, { content: 'hello' })
    vi.advanceTimersByTime(500)
    expect(getCachedResponse(key)).toEqual({ content: 'hello' })
    vi.advanceTimersByTime(600)
    expect(getCachedResponse(key)).toBeNull()
  })

  it('evicts the least recently used entry', () => {
    for (let i = 0; i < 100; i++) {
      setCachedResponse('key-' + i, { content: 'reply ' + i })
    }
    // Touch key-0 so key-1 becomes the oldest entry
    expect(getCachedResponse('key-0')).toEqual({ content: 'reply 0' })
    setCachedResponse('key-100', { content: 'reply 100' })
    expect(getCachedResponse('key-1')).toBeNull()
    expect(getCachedResponse('key-0')).toEqual({ content: 'reply 0' })
    expect(getResponseCacheStats().size).toBe(100)
  })

  it('ignores empty content and a TTL of zero', () => {
    const key = cacheKey('m', [{ role: 'user', content: 'hi' }], {})
    setCachedResponse(key, { content: '' })
    expect(getCachedResponse(key)).toBeNull()
    process.env.X1_RESPONSE_CACHE_TTL_MS = '0'
    setCachedResponse(key, { content: 'hello' })
    expect(getCachedResponse(key)).toBeNull()
  })
})


describe('response cache expiry purge', () => {
  it('purges expired entries before evicting live ones', () => {
    vi.useFakeTimers()
    // The oldest entry must still be live or ordinary LRU eviction also passes.
    process.env.X1_RESPONSE_CACHE_TTL_MS = '60000'
    setCachedResponse('oldest-live', { content: 'keep' })
    process.env.X1_RESPONSE_CACHE_TTL_MS = '1000'
    setCachedResponse('old', { content: 'old' })
    setCachedResponse('another-expired', { content: 'old' })
    vi.advanceTimersByTime(2000)
    process.env.X1_RESPONSE_CACHE_TTL_MS = '60000'
    for (let i = 0; i < 97; i++) setCachedResponse('live-' + i, { content: 'r' + i })
    setCachedResponse('new', { content: 'new' })
    expect(getResponseCacheStats()).toEqual({ size: 99, sets: 101, hits: 0, misses: 0 })
    expect(getCachedResponse('oldest-live')).toEqual({ content: 'keep' })
    expect(getCachedResponse('new')).toEqual({ content: 'new' })
    expect(getCachedResponse('old')).toBeNull()
    expect(getResponseCacheStats()).toEqual({ size: 99, sets: 101, hits: 2, misses: 1 })
  })
})
