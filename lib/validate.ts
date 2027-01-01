// Shared input validation for API routes and the UI.

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const MAX_TITLE_LEN = 200
export const MAX_CONTENT_LEN = 100000
export const MAX_IMAGES = 4
export const MAX_IMAGE_CHARS = 8_000_000 // ~5 MB image as a base64 data URL
export const IMAGE_DATA_URL_RE = /^data:image\/(png|jpeg|webp|gif);base64,/i

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_RE.test(value)
}

export function isValidImageList(value: unknown): value is string[] {
  if (!Array.isArray(value) || value.length > MAX_IMAGES) return false
  return value.every(img => {
    if (typeof img !== 'string' || img.length > MAX_IMAGE_CHARS) return false
    const prefix = IMAGE_DATA_URL_RE.exec(img)
    if (!prefix) return false
    const data = img.slice(prefix[0].length)
    // Accept both padded and unpadded base64. Check the alphabet separately
    // to keep validation linear even on a multi-megabyte attachment.
    const end = data.endsWith('==') ? 2 : data.endsWith('=') ? 1 : 0
    const size = data.length - end
    return size >= 2 && size % 4 !== 1 && (!end || data.length % 4 === 0)
      && !/[^a-zA-Z0-9+/]/.test(data.slice(0, size))
  })
}

export interface Perf {
  tps: number
  evalCount: number
  promptTokens: number
  totalMs: number
}

export function isValidPerf(value: unknown): value is Perf {
  if (typeof value !== 'object' || value === null) return false
  const p = value as Record<string, unknown>
  return ['tps', 'evalCount', 'promptTokens', 'totalMs'].every(
    (k) => typeof p[k] === 'number' && Number.isFinite(p[k]) && p[k] >= 0
  )
}
