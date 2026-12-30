import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { GET, PUT, POST } from '@/app/api/workspace/route'
import { closeDb, listChats, listMessages } from '@/lib/db'
import { MAX_CONTENT_LEN, MAX_TITLE_LEN } from '@/lib/validate'

let dir: string

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'x1chat-workspace-'))
  process.env.X1_DB_PATH = path.join(dir, 'test.db')
  closeDb()
})

afterEach(() => {
  closeDb()
  delete process.env.X1_DB_PATH
  fs.rmSync(dir, { recursive: true, force: true })
})

function makeRequest(
  method: 'PUT' | 'POST',
  body: string,
  headers: Record<string, string> = {},
  url = 'http://localhost:3000/api/workspace'
) {
  const req = new Request(url, { method, body })
  const h = new Headers(headers)
  // Fetch's Request constructor strips the forbidden `host` header;
  // attach Headers directly so tests match an incoming HTTP request.
  Object.defineProperty(req, 'headers', { value: h })
  return req
}

function sameOriginHeaders(extra: Record<string, string> = {}) {
  return {
    'Content-Type': 'application/json',
    Host: 'localhost:3000',
    Origin: 'http://localhost:3000',
    ...extra,
  }
}

const validMessage = { role: 'user', content: 'Hello workspace' }
const validChat = {
  title: 'Restored chat',
  pinned: true,
  messages: [validMessage],
}

describe('GET /api/workspace', () => {
  it('returns {} initially with no-store JSON headers', async () => {
    const res = GET()
    expect(res.status).toBe(200)
    expect(res.headers.get('Content-Type')).toBe('application/json')
    expect(res.headers.get('Cache-Control')).toBe('no-store')
    expect(await res.text()).toBe('{}')
  })

  it('returns stored JSON after PUT across database reopen', async () => {
    const payload = JSON.stringify({ layout: 'split', draft: 'synthetic note' })
    const putRes = await PUT(makeRequest('PUT', payload, sameOriginHeaders()))
    expect(putRes.status).toBe(204)

    closeDb()

    const getRes = GET()
    expect(getRes.status).toBe(200)
    expect(getRes.headers.get('Content-Type')).toBe('application/json')
    expect(getRes.headers.get('Cache-Control')).toBe('no-store')
    expect(await getRes.text()).toBe(payload)
  })
})

describe('PUT /api/workspace', () => {
  it('accepts same-origin JSON (including charset param) and persists', async () => {
    const payload = JSON.stringify({ sidebar: { open: true }, activeChatId: 'chat-1' })
    const res = await PUT(
      makeRequest('PUT', payload, sameOriginHeaders({ 'Content-Type': 'application/json; charset=utf-8' }))
    )
    expect(res.status).toBe(204)
    expect(await res.text()).toBe('')
    expect(await GET().text()).toBe(payload)
  })

  it('accepts local JSON requests without an Origin header', async () => {
    const payload = JSON.stringify({ local: true })
    const res = await PUT(makeRequest('PUT', payload, { 'Content-Type': 'application/json' }))
    expect(res.status).toBe(204)
    expect(await GET().text()).toBe(payload)
  })

  it('rejects wrong or missing Content-Type without overwriting saved data', async () => {
    const initial = JSON.stringify({ saved: 1 })
    expect((await PUT(makeRequest('PUT', initial, sameOriginHeaders()))).status).toBe(204)

    for (const headers of [
      { Host: 'localhost:3000', Origin: 'http://localhost:3000' },
      sameOriginHeaders({ 'Content-Type': 'text/plain' }),
      sameOriginHeaders({ 'Content-Type': 'Application/JSON' }),
    ]) {
      const res = await PUT(makeRequest('PUT', JSON.stringify({ saved: 2 }), headers))
      expect(res.status).toBe(400)
    }

    expect(await GET().text()).toBe(initial)
  })

  it('rejects untrusted or malformed Origin without overwriting saved data', async () => {
    const initial = JSON.stringify({ saved: 'ok' })
    expect((await PUT(makeRequest('PUT', initial, sameOriginHeaders()))).status).toBe(204)

    for (const headers of [
      sameOriginHeaders({ Origin: 'https://evil.example' }),
      sameOriginHeaders({ Origin: 'http://localhost:4000' }),
      sameOriginHeaders({ Origin: 'not-a-url' }),
      { 'Content-Type': 'application/json', Origin: 'http://localhost:3000' },
    ]) {
      const res = await PUT(makeRequest('PUT', JSON.stringify({ saved: 'bad' }), headers))
      expect(res.status).toBe(400)
    }

    expect(await GET().text()).toBe(initial)
  })

  it('accepts a 4,000,000-char JSON object and rejects a 4,000,001-char body', async () => {
    const wrapper = '{"a":""}'
    const atLimit = `{"a":"${'x'.repeat(4_000_000 - wrapper.length)}"}`
    expect(atLimit.length).toBe(4_000_000)
    const okRes = await PUT(makeRequest('PUT', atLimit, sameOriginHeaders()))
    expect(okRes.status).toBe(204)

    const overLimit = `{"a":"${'x'.repeat(4_000_001 - wrapper.length)}"}`
    expect(overLimit.length).toBe(4_000_001)
    const badRes = await PUT(makeRequest('PUT', overLimit, sameOriginHeaders()))
    expect(badRes.status).toBe(400)

    expect((await GET().text()).length).toBe(4_000_000)
  })

  it('rejects non-JSON bodies and JSON values that do not start with {', async () => {
    const initial = JSON.stringify({ keep: true })
    expect((await PUT(makeRequest('PUT', initial, sameOriginHeaders()))).status).toBe(204)

    for (const body of ['{not json', '[]', '"text"', '42', ' {"keep":false}']) {
      const res = await PUT(makeRequest('PUT', body, sameOriginHeaders()))
      expect(res.status).toBe(400)
    }

    expect(await GET().text()).toBe(initial)
  })
})

describe('POST /api/workspace', () => {
  it('rejects non-local requests with 403', async () => {
    const body = JSON.stringify([validChat])
    const nonLocalHeaders: Record<string, string>[] = [
      { Host: 'localhost:3000', Origin: 'http://localhost:3000' },
      sameOriginHeaders({ 'Content-Type': 'text/plain' }),
      sameOriginHeaders({ Origin: 'https://evil.example' }),
      sameOriginHeaders({ Origin: 'http://localhost:4000' }),
      sameOriginHeaders({ Origin: 'not-a-url' }),
      { 'Content-Type': 'application/json', Origin: 'http://localhost:3000' },
    ]
    for (const headers of nonLocalHeaders) {
      const res = await POST(makeRequest('POST', body, headers))
      expect(res.status).toBe(403)
    }
    expect(await listChats()).toEqual([])
  })

  it('restores valid chats with fresh IDs and persists messages across reopen', async () => {
    const payload = [
      {
        id: 'old-chat-id',
        title: 'First restored',
        pinned: true,
        messages: [
          {
            id: 'old-msg-1',
            role: 'user',
            content: 'Question',
            images: ['data:image/png;base64,QQ=='],
          },
          {
            id: 'old-msg-2',
            role: 'assistant',
            content: 'Answer',
            stopped: true,
            perf: { tps: 12.5, evalCount: 10, promptTokens: 4, totalMs: 800 },
          },
        ],
      },
      {
        title: 'Second restored',
        pinned: false,
        messages: [{ role: 'system', content: 'Be brief' }],
      },
    ]

    const res = await POST(makeRequest('POST', JSON.stringify(payload), sameOriginHeaders()))
    expect(res.status).toBe(200)
    const restored = await res.json()
    expect(restored).toHaveLength(2)
    expect(restored[0].id).not.toBe('old-chat-id')
    expect(restored[0].messages[0].id).not.toBe('old-msg-1')

    closeDb()
    const savedChats = await listChats()
    expect(savedChats).toHaveLength(2)

    const firstMessages = await listMessages(restored[0].id)
    expect(firstMessages.map(m => m.content)).toEqual(['Question', 'Answer'])
    expect(firstMessages[0].images).toEqual(['data:image/png;base64,QQ=='])
    expect(firstMessages[1].stopped).toBe(true)
    expect(firstMessages[1].perf).toEqual({ tps: 12.5, evalCount: 10, promptTokens: 4, totalMs: 800 })
  })

  it('accepts local restore requests without an Origin header', async () => {
    const res = await POST(
      makeRequest('POST', JSON.stringify([validChat]), { 'Content-Type': 'application/json' })
    )
    expect(res.status).toBe(200)
    expect(await res.json()).toHaveLength(1)
  })

  it('rejects non-JSON, non-array, empty, and over-limit (>2000) payloads with 400', async () => {
    const tooMany = Array.from({ length: 2001 }, () => validChat)
    for (const body of ['{not json', '{}', '[]', JSON.stringify(tooMany)]) {
      const res = await POST(makeRequest('POST', body, sameOriginHeaders()))
      expect(res.status).toBe(400)
    }
    expect(await listChats()).toEqual([])
  })

  it('rejects invalid chat entries without partially restoring valid ones', async () => {
    const invalidChats = [
      null,
      { pinned: false, messages: [] },
      { title: '   ', pinned: false, messages: [] },
      { title: 'a'.repeat(MAX_TITLE_LEN + 1), pinned: false, messages: [] },
      { title: 'Bad pinned', pinned: 'yes', messages: [] },
      { title: 'Bad messages', pinned: false, messages: 'nope' },
    ]

    for (const bad of invalidChats) {
      const res = await POST(makeRequest('POST', JSON.stringify([validChat, bad]), sameOriginHeaders()))
      expect(res.status).toBe(400)
    }
    expect(await listChats()).toEqual([])
  })

  it('rejects invalid message entries without creating any chat', async () => {
    const invalidMessages = [
      null,
      { role: 'admin', content: 'hi' },
      { role: 'user', content: 42 },
      { role: 'user', content: 'a'.repeat(MAX_CONTENT_LEN + 1) },
      { role: 'user', content: 'hi', images: ['not-a-data-url'] },
      { role: 'assistant', content: 'hi', perf: { tps: 'fast' } },
    ]

    for (const bad of invalidMessages) {
      const payload = [{ title: 'With bad msg', pinned: false, messages: [validMessage, bad] }]
      const res = await POST(makeRequest('POST', JSON.stringify(payload), sameOriginHeaders()))
      expect(res.status).toBe(400)
    }
    expect(await listChats()).toEqual([])
  })
})
