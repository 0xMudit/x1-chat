import { describe, it, expect } from 'vitest'
import { isUuid, isValidImageList, isValidPerf, MAX_IMAGE_CHARS } from '@/lib/validate'

const png = 'data:image/png;base64,AAAA'

describe('isUuid', () => {
  it('accepts UUID strings', () => {
    expect(isUuid('422156f4-2d66-4dfa-95b6-8418601f2b45')).toBe(true)
  })

  it('rejects other values', () => {
    expect(isUuid('not-a-uuid')).toBe(false)
    expect(isUuid(null)).toBe(false)
    expect(isUuid(123)).toBe(false)
  })
})

describe('isValidImageList', () => {
  it('accepts up to 4 valid data URLs', () => {
    expect(isValidImageList([png, png, png, png])).toBe(true)
  })

  it('rejects more than 4 images', () => {
    expect(isValidImageList([png, png, png, png, png])).toBe(false)
  })

  it('rejects non-image data and wrong types', () => {
    expect(isValidImageList(['not-an-image'])).toBe(false)
    expect(isValidImageList(['data:text/plain;base64,AAAA'])).toBe(false)
    expect(isValidImageList(['data:image/svg+xml;base64,AAAA'])).toBe(false)
    expect(isValidImageList('data:image/png;base64,AAAA')).toBe(false)
  })

  it('rejects an image that is too large', () => {
    const huge = png + 'A'.repeat(MAX_IMAGE_CHARS)
    expect(isValidImageList([huge])).toBe(false)
  })

  it('accepts jpeg, webp and gif', () => {
    expect(isValidImageList([
      'data:image/jpeg;base64,AA',
      'data:image/webp;base64,AA',
      'data:image/gif;base64,AA',
    ])).toBe(true)
  })
})

describe('isValidPerf', () => {
  const ok = { tps: 12.5, evalCount: 10, promptTokens: 4, totalMs: 800 }

  it('accepts numeric perf data', () => {
    expect(isValidPerf(ok)).toBe(true)
  })

  it('rejects missing or non-numeric fields', () => {
    expect(isValidPerf({ tps: 'fast' })).toBe(false)
    expect(isValidPerf(null)).toBe(false)
    expect(isValidPerf({ ...ok, totalMs: Number.NaN })).toBe(false)
  })
})
