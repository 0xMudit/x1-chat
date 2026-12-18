// Short in-memory cache for the local model model list.
// The list changes rarely, so repeated header loads can skip /api/tags.

const TTL_MS = 30_000

let cached: { data: unknown; at: number } | null = null

export function getCachedModels(): unknown | null {
  if (!cached) return null
  if (Date.now() - cached.at > TTL_MS) return null
  return cached.data
}

export function setCachedModels(data: unknown): void {
  cached = { data, at: Date.now() }
}

export function clearModelsCache(): void {
  cached = null
}
