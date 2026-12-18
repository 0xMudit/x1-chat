// Server-side LRU cache for canonical system prompts.
// local model reuses its KV cache when consecutive requests start with the same
// tokens. Keeping the system prompt byte-identical and first lets that prefix
// cache hit, and avoids normalizing the same prompt on every request.

const MAX_ENTRIES = 200

type Entry = { value: string; hits: number }

const cache = new Map<string, Entry>()
const stats = { hits: 0, misses: 0 }

export function getCanonicalSystemPrompt(model: string, raw: string): { text: string; hit: boolean } {
  const trimmed = raw.trim()
  if (!trimmed) return { text: '', hit: false }

  const key = `${model}\u0000${trimmed}`
  const existing = cache.get(key)
  if (existing) {
    existing.hits++
    stats.hits++
    cache.delete(key)
    cache.set(key, existing)
    return { text: existing.value, hit: true }
  }

  stats.misses++
  cache.set(key, { value: trimmed, hits: 0 })
  if (cache.size > MAX_ENTRIES) {
    const oldest = cache.keys().next().value
    if (oldest !== undefined) cache.delete(oldest)
  }
  return { text: trimmed, hit: false }
}

export function getPromptCacheStats() {
  return { ...stats, size: cache.size }
}
