import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import type { NextRequest } from 'next/server'
import { GET } from '@/app/api/models/route'
import { clearModelsCache } from '@/lib/models-cache'

function request(url = 'http://localhost/api/models') {
  return new Request(url) as unknown as NextRequest
}

beforeEach(() => {
  clearModelsCache()
})

afterEach(() => {
  clearModelsCache()
  vi.unstubAllGlobals()
})

describe('GET /api/models', () => {
  it('caches a successful model list and refreshes on demand', async () => {
    const data = { models: [{ name: 'Qwen3.5-0.8B' }] }
    const fetchMock = vi.fn().mockImplementation(async () =>
      new Response(JSON.stringify(data), { status: 200, headers: { 'Content-Type': 'application/json' } })
    )
    vi.stubGlobal('fetch', fetchMock)

    const first = await GET(request())
    expect(first.status).toBe(200)
    expect(first.headers.get('X-Cache')).toBe('miss')
    expect((await first.json()).models[0].name).toBe('Qwen3.5-0.8B')

    const second = await GET(request())
    expect(second.status).toBe(200)
    expect(second.headers.get('X-Cache')).toBe('hit')
    expect(fetchMock).toHaveBeenCalledTimes(1)

    const refreshed = await GET(request('http://localhost/api/models?refresh=1'))
    expect(refreshed.status).toBe(200)
    expect(refreshed.headers.get('X-Cache')).toBe('miss')
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('returns 503 when the local engine is unreachable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    const res = await GET(request())
    expect(res.status).toBe(503)
    const body = await res.json()
    expect(body.error).toContain('built-in model is unavailable')
  })
})
