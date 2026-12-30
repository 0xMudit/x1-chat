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
      for (const line of lines) controller.enqueue(encoder.encode("data: " + JSON.stringify(line) + '\n'))
      controller.close()
    },
  })
}

function parseNdjson(text: string): Array<Record<string, any>> {
  return text.trim().split('\n').filter(Boolean).map(l => JSON.parse(l))
}

const okMessage = { role: 'user', content: 'hi' }

describe('POST /api/chat validation', () => {
  beforeEach(() => clearResponseCache())

  afterEach(() => {
    clearResponseCache()
    vi.unstubAllGlobals()
  })

  it('rejects invalid JSON', async () => {
    expect((await post('{not json')).status).toBe(400)
  })

  it('rejects a missing model or messages', async () => {
    expect((await post(JSON.stringify({ messages: [okMessage] }))).status).toBe(400)
    expect((await post(JSON.stringify({ model: 'Qwen3.5-0.8B', messages: [] }))).status).toBe(400)
    expect((await post(JSON.stringify({ model: 'Qwen3.5-0.8B' }))).status).toBe(400)
  })

  it('rejects an invalid model name', async () => {
    expect((await post(JSON.stringify({ model: '   ', messages: [okMessage] }))).status).toBe(400)
    expect(
      (await post(JSON.stringify({ model: 'm'.repeat(201), messages: [okMessage] }))).status
    ).toBe(400)
  })

  it('rejects too many messages and non-string fields', async () => {
    const many = Array.from({ length: 1001 }, () => okMessage)
    expect((await post(JSON.stringify({ model: 'Qwen3.5-0.8B', messages: many }))).status).toBe(400)
    expect(
      (await post(JSON.stringify({ model: 'Qwen3.5-0.8B', messages: [{ role: 'user', content: 42 }] }))).status
    ).toBe(400)
  })

  it('rejects a message that is too long', async () => {
    const long = { role: 'user', content: 'a'.repeat(100001) }
    expect((await post(JSON.stringify({ model: 'Qwen3.5-0.8B', messages: [long] }))).status).toBe(400)
  })

  it.each([
    ['spaces only', [{ role: 'user', content: '   ' }]],
    ['newlines and tabs only', [{ role: 'user', content: '\n\t  ' }]],
    ['empty user content', [{ role: 'user', content: '' }]],
    ['whitespace user content with empty images list', [{ role: 'user', content: '   ', images: [] }]],
    ['whitespace user content with blank image entries', [{ role: 'user', content: '   ', images: ['', '   '] }]],
    ['trailing whitespace user message in history', [okMessage, { role: 'assistant', content: 'hello' }, { role: 'user', content: '  \n\t ' }]],
  ])('rejects %s before invoking the model', async (_label, messages) => {
    const fetchMock = vi.fn().mockRejectedValue(new Error('should not call engine'))
    vi.stubGlobal('fetch', fetchMock)

    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await post(JSON.stringify({ model: 'Qwen3.5-0.8B', messages }))
      expect(res.status).toBe(400)
      expect(await res.json()).toEqual({ error: 'Invalid message fields' })
    }
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('allows attachment-only and non-user whitespace messages', async () => {
    const okStream = () => ndjsonStream([
      { choices: [{ delta: { content: 'ok' } }] },
      { choices: [], usage: { completion_tokens: 1, prompt_tokens: 1 } },
    ])
    const fetchMock = vi.fn().mockImplementation(async () =>
      new Response(okStream(), { status: 200, headers: { 'Content-Type': 'application/x-ndjson' } })
    )
    vi.stubGlobal('fetch', fetchMock)

    const withImage = await post(JSON.stringify({
      model: 'Qwen3.5-0.8B',
      messages: [{ role: 'user', content: '   ', images: ['data:image/png;base64,AAAA'] }],
      cache: false,
    }))
    expect(withImage.status).toBe(200)
    await withImage.text()

    const withWhitespaceSystem = await post(JSON.stringify({
      model: 'Qwen3.5-0.8B',
      messages: [{ role: 'system', content: '   ' }, okMessage],
      cache: false,
    }))
    expect(withWhitespaceSystem.status).toBe(200)
    await withWhitespaceSystem.text()

    const withWhitespaceAssistant = await post(JSON.stringify({
      model: 'Qwen3.5-0.8B',
      messages: [okMessage, { role: 'assistant', content: '   ' }, { role: 'user', content: 'follow up' }],
      cache: false,
    }))
    expect(withWhitespaceAssistant.status).toBe(200)
    await withWhitespaceAssistant.text()

    expect(fetchMock).toHaveBeenCalledTimes(3)
  })
})

describe('POST /api/chat streaming and caching', () => {
  const completeStream = () => ndjsonStream([
    { choices: [{ delta: { content: 'Hello ' } }] },
    { choices: [{ delta: { content: 'world' } }] },
    { choices: [], usage: { completion_tokens: 2, prompt_tokens: 5 },
      timings: { predicted_ms: 2000, prompt_ms: 4 } },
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
      model: 'Qwen3.5-0.8B',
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

    // A stale client label must not split the cache of a single serving engine.
    const second = await post(body.replace('Qwen3.5-0.8B','stale-client-label'))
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
      model: 'Qwen3.5-0.8B',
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
      model: 'Qwen3.5-0.8B',
      messages: [okMessage],
      options: { num_ctx: 1024 },
    })
    const third = await post(cachedBody)
    expect(third.headers.get('X-Response-Cache')).toBe('miss')
    await third.text()
  })

  it('does not cache an incomplete stream', async () => {
    const fetchMock = vi.fn().mockImplementation(async () =>
      new Response(ndjsonStream([{ choices: [{ delta: { content: 'partial' } }] }]), { status: 200 })
    )
    vi.stubGlobal('fetch', fetchMock)

    const body = JSON.stringify({ model: 'Qwen3.5-0.8B', messages: [okMessage] })
    await (await post(body)).text()
    const second = await post(body)
    expect(second.headers.get('X-Response-Cache')).toBe('miss')
    await second.text()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('streams native chat completions with the selected temperature', async () => {
    const fetchMock = vi.fn().mockImplementation(async () =>
      new Response(completeStream(), { status: 200 })
    )
    vi.stubGlobal('fetch', fetchMock)

    const res = await post(JSON.stringify({
      model: 'Qwen3.5-0.8B',
      messages: [okMessage],
      options: { num_ctx: 2048, temperature: 0.5 },
    }))
    await res.text()

    const sent = JSON.parse(fetchMock.mock.calls[0][1].body)
    expect(sent.model).toBe('Qwen3.5-0.8B')
    expect(sent.stream_options.include_usage).toBe(true)
    expect(sent.temperature).toBe(0.5)
    expect(fetchMock.mock.calls[0][0]).toContain('/v1/chat/completions')
  })

  it('returns 503 when the local engine is unreachable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    const res = await post(JSON.stringify({ model: 'Qwen3.5-0.8B', messages: [okMessage] }))
    expect(res.status).toBe(503)
  })
})
