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
  it('loads the model with keep-alive and max-performance options', async () => {
    const fetchMock = vi.fn().mockImplementation(async () =>
      new Response(JSON.stringify({ done: true }), { status: 200 })
    )
    vi.stubGlobal('fetch', fetchMock)

    const res = await POST(request(JSON.stringify({ model: 'llama3.2' })))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ loaded: true, model: 'llama3.2' })

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0]
    expect(String(url)).toContain('/api/generate')
    const sent = JSON.parse(init.body)
    expect(sent.model).toBe('llama3.2')
    expect(sent.keep_alive).toBe(-1)
    expect(sent.options.num_thread).toBeGreaterThanOrEqual(1)
    expect(sent.options.num_batch).toBe(1024)
  })

  it('rejects an invalid model name', async () => {
    expect((await POST(request('{bad'))).status).toBe(400)
    expect((await POST(request(JSON.stringify({})))).status).toBe(400)
    expect((await POST(request(JSON.stringify({ model: '   ' })))).status).toBe(400)
    expect((await POST(request(JSON.stringify({ model: 'm'.repeat(201) })))).status).toBe(400)
  })

  it('returns 503 when Ollama is unreachable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    const res = await POST(request(JSON.stringify({ model: 'llama3.2' })))
    expect(res.status).toBe(503)
  })
})
