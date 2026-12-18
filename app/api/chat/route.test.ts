import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { POST } from '@/app/api/chat/route'
import { clearResponseCache } from '@/lib/response-cache'

type ChatRequest = Parameters<typeof POST>[0]

function post(body: string): Promise<Response> {
  const req = new Request('http://localhost/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
  })
  return POST(req as unknown as ChatRequest)
}

function ndjsonStream(lines: unknown[]) {
  const encoder = new TextEncoder()
  return new ReadableStream({
    start(controller) {
      for (const line of lines) controller.enqueue(encoder.encode(JSON.stringify(line) + '\n'))
      controller.close()
    },
  })
}

function parseNdjson(text: string): Array<Record<string, any>> {
  return text.trim().split('\n').filter(Boolean).map(l => JSON.parse(l))
}

const okMessage = { role: 'user', content: 'hi' }

describe('POST /api/chat validation', () => {
  it('rejects invalid JSON', async () => {
    expect((await post('{not json')).status).toBe(400)
  })

  it('rejects a missing model or messages', async () => {
    expect((await post(JSON.stringify({ messages: [okMessage] }))).status).toBe(400)
    expect((await post(JSON.stringify({ model: 'llama3.2', messages: [] }))).status).toBe(400)
    expect((await post(JSON.stringify({ model: 'llama3.2' }))).status).toBe(400)
  })

  it('rejects an invalid model name', async () => {
    expect((await post(JSON.stringify({ model: '   ', messages: [okMessage] }))).status).toBe(400)
    expect(
      (await post(JSON.stringify({ model: 'm'.repeat(201), messages: [okMessage] }))).status
    ).toBe(400)
  })

  it('rejects too many messages and non-string fields', async () => {
    const many = Array.from({ length: 1001 }, () => okMessage)
    expect((await post(JSON.stringify({ model: 'llama3.2', messages: many }))).status).toBe(400)
    expect(
      (await post(JSON.stringify({ model: 'llama3.2', messages: [{ role: 'user', content: 42 }] }))).status
    ).toBe(400)
  })

  it('rejects a message that is too long', async () => {
    const long = { role: 'user', content: 'a'.repeat(100001) }
    expect((await post(JSON.stringify({ model: 'llama3.2', messages: [long] }))).status).toBe(400)
  })
})

describe('POST /api/chat streaming and caching', () => {
  const completeStream = () => ndjsonStream([
    { message: { content: 'Hello ' }, done: false },
    {
      message: { content: 'world' },
      done: true,
      eval_count: 2,
      eval_duration: 2e9,
      prompt_eval_count: 5,
      total_duration: 4e6,
    },
  ])

  beforeEach(() => clearResponseCache())

  afterEach(() => {
    clearResponseCache()
    vi.unstubAllGlobals()
  })

  it('streams a reply with no-buffer headers and serves a repeat from cache', async () => {
    const fetchMock = vi.fn().mockImplementation(async () =>
      new Response(completeStream(), { status: 200, headers: { 'Content-Type': 'application/x-ndjson' } })
    )
    vi.stubGlobal('fetch', fetchMock)

    const body = JSON.stringify({
      model: 'llama3.2',
      messages: [okMessage],
      options: { num_ctx: 1024 },
    })

    const first = await post(body)
    expect(first.status).toBe(200)
    expect(first.headers.get('X-Response-Cache')).toBe('miss')
    expect(first.headers.get('Cache-Control')).toContain('no-transform')
    expect(first.headers.get('X-Accel-Buffering')).toBe('no')
    const firstLines = parseNdjson(await first.text())
    expect(firstLines.map(l => l.message.content).join('')).toBe('Hello world')
    expect(firstLines[firstLines.length - 1]?.done).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    const second = await post(body)
    expect(second.status).toBe(200)
    expect(second.headers.get('X-Response-Cache')).toBe('hit')
    const secondLines = parseNdjson(await second.text())
    expect(secondLines.map(l => l.message.content).join('')).toBe('Hello world')
    expect(secondLines[secondLines.length - 1]?.done).toBe(true)
    expect(secondLines[secondLines.length - 1]?.eval_count).toBe(2)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('bypasses the cache when cache is false', async () => {
    const fetchMock = vi.fn().mockImplementation(async () =>
      new Response(completeStream(), { status: 200 })
    )
    vi.stubGlobal('fetch', fetchMock)

    const body = JSON.stringify({
      model: 'llama3.2',
      messages: [okMessage],
      cache: false,
      options: { num_ctx: 1024 },
    })

    const first = await post(body)
    expect(first.headers.get('X-Response-Cache')).toBe('bypass')
    await first.text()
    const second = await post(body)
    expect(second.headers.get('X-Response-Cache')).toBe('bypass')
    await second.text()
    expect(fetchMock).toHaveBeenCalledTimes(2)

    const cachedBody = JSON.stringify({
      model: 'llama3.2',
      messages: [okMessage],
      options: { num_ctx: 1024 },
    })
    const third = await post(cachedBody)
    expect(third.headers.get('X-Response-Cache')).toBe('miss')
    await third.text()
  })

  it('does not cache an incomplete stream', async () => {
    const fetchMock = vi.fn().mockImplementation(async () =>
      new Response(ndjsonStream([{ message: { content: 'partial' }, done: false }]), { status: 200 })
    )
    vi.stubGlobal('fetch', fetchMock)

    const body = JSON.stringify({ model: 'llama3.2', messages: [okMessage] })
    await (await post(body)).text()
    const second = await post(body)
    expect(second.headers.get('X-Response-Cache')).toBe('miss')
    await second.text()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('sends max-performance options and keeps the model loaded', async () => {
    const fetchMock = vi.fn().mockImplementation(async () =>
      new Response(completeStream(), { status: 200 })
    )
    vi.stubGlobal('fetch', fetchMock)

    const res = await post(JSON.stringify({
      model: 'llama3.2',
      messages: [okMessage],
      options: { num_ctx: 2048, temperature: 0.5 },
    }))
    await res.text()

    const sent = JSON.parse(fetchMock.mock.calls[0][1].body)
    expect(sent.keep_alive).toBe(-1)
    expect(sent.options.num_thread).toBeGreaterThanOrEqual(1)
    expect(sent.options.num_batch).toBe(1024)
    expect(sent.options.num_ctx).toBe(2048)
    expect(sent.options.temperature).toBe(0.5)
  })

  it('returns 503 when Ollama is unreachable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    const res = await post(JSON.stringify({ model: 'llama3.2', messages: [okMessage] }))
    expect(res.status).toBe(503)
  })
})
