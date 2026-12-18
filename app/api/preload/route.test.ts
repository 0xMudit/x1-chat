import { describe, it, expect, afterEach, vi } from 'vitest'
import type { NextRequest } from 'next/server'
import { POST } from '@/app/api/preload/route'

function request(body: string) {
  return new Request('http://localhost/api/preload', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
  }) as unknown as NextRequest
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('POST /api/preload', () => {
  it('checks the resident engine without sending a prompt', async () => {
    const fetchMock = vi.fn().mockImplementation(async () =>
      new Response(JSON.stringify({ done: true }), { status: 200 })
    )
    vi.stubGlobal('fetch', fetchMock)

    const res = await POST(request(JSON.stringify({ model: 'Qwen3.5-0.8B' })))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ loaded: true, model: 'Qwen3.5-0.8B' })

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0]
    expect(String(url)).toContain('/health')
    expect(init.body).toBeUndefined()
  })

  it('rejects an invalid model name', async () => {
    expect((await POST(request('{bad'))).status).toBe(400)
    expect((await POST(request(JSON.stringify({})))).status).toBe(400)
    expect((await POST(request(JSON.stringify({ model: '   ' })))).status).toBe(400)
    expect((await POST(request(JSON.stringify({ model: 'm'.repeat(201) })))).status).toBe(400)
  })

  it('returns 503 when the local engine is unreachable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    const res = await POST(request(JSON.stringify({ model: 'Qwen3.5-0.8B' })))
    expect(res.status).toBe(503)
  })
})
