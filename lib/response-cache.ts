// Server-side LRU + TTL cache for completed chat replies.
// Identical requests (same model, windowed messages, and options) are replayed
// as a stream instead of running the model again.

import { createHash } from 'node:crypto'

export interface CachedPerf {
  tps: number
  evalCount: number
  promptTokens: number
  totalMs: number
}

export interface CachedResponse {
  content: string
  perf?: CachedPerf
}

const MAX_ENTRIES = 100
const DEFAULT_TTL_MS = 10 * 60 * 1000

type Entry = { value: CachedResponse; expiresAt: number }

const cache = new Map<string, Entry>()
const stats = { hits: 0, misses: 0, sets: 0 }

function ttlMs(): number {
  const n = Number(process.env.X1_RESPONSE_CACHE_TTL_MS)
  return Number.isFinite(n) && n >= 0 ? n : DEFAULT_TTL_MS
}

export function cacheKey(model: string, messages: unknown, options: unknown): string {
  const hash = createHash('sha256')
  hash.update(JSON.stringify({ model, messages, options }))
  return hash.digest('hex')
}

export function getCachedResponse(key: string): CachedResponse | null {
  const entry = cache.get(key)
  if (!entry) {
    stats.misses++
    return null
  }
  if (entry.expiresAt <= Date.now()) {
    cache.delete(key)
    stats.misses++
    return null
  }
  stats.hits++
  cache.delete(key)
  cache.set(key, entry)
  return entry.value
}

export function setCachedResponse(key: string, value: CachedResponse): void {
  const ttl = ttlMs()
  if (ttl <= 0 || !value.content) return
  cache.set(key, { value, expiresAt: Date.now() + ttl })
  stats.sets++
  if (cache.size > MAX_ENTRIES) {
    const now = Date.now()
    for (const [k, entry] of cache) {
      if (entry.expiresAt <= now) cache.delete(k)
    }
  }
  if (cache.size > MAX_ENTRIES) {
    const oldest = cache.keys().next().value
    if (oldest !== undefined) cache.delete(oldest)
  }
}

export function clearResponseCache(): void {
  cache.clear()
  stats.hits = 0
  stats.misses = 0
  stats.sets = 0
}

export function getResponseCacheStats() {
  return { ...stats, size: cache.size }
}
