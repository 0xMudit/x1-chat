import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { closeDb } from '@/lib/db'
import { GET as listChatsRoute, POST as createChatRoute } from '@/app/api/chats/route'
import { POST as addMessageRoute } from '@/app/api/chats/[id]/messages/route'

let dir: string

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'x1chat-api-'))
  process.env.X1_DB_PATH = path.join(dir, 'test.db')
  closeDb()
})

afterEach(() => {
  closeDb()
  delete process.env.X1_DB_PATH
  fs.rmSync(dir, { recursive: true, force: true })
})

function jsonRequest(url: string, body: unknown) {
  return new Request(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

describe('/api/chats', () => {
  it('creates and lists a chat', async () => {
    const created = await createChatRoute(jsonRequest('http://localhost/api/chats', { title: 'Hello' }))
    expect(created.status).toBe(201)
    const chat = await created.json()
    expect(chat.title).toBe('Hello')

    const listed = await listChatsRoute()
    expect(listed.status).toBe(200)
    const chats = await listed.json()
    expect(chats.map((c: { id: string }) => c.id)).toContain(chat.id)
  })

  it('rejects a missing, blank, or too long title', async () => {
    for (const body of [{}, { title: '' }, { title: '   ' }, { title: 'a'.repeat(201) }]) {
      const res = await createChatRoute(jsonRequest('http://localhost/api/chats', body))
      expect(res.status).toBe(400)
    }
  })

  it('rejects a non-boolean pinned value', async () => {
    const res = await createChatRoute(jsonRequest('http://localhost/api/chats', { title: 'ok', pinned: 'yes' }))
    expect(res.status).toBe(400)
  })
})

describe('/api/chats/[id]/messages', () => {
  async function newChatId() {
    const res = await createChatRoute(jsonRequest('http://localhost/api/chats', { title: 'Messages' }))
    const chat = await res.json()
    return chat.id as string
  }

  it('rejects a bad role', async () => {
    const id = await newChatId()
    const res = await addMessageRoute(
      jsonRequest(`http://localhost/api/chats/${id}/messages`, { role: 'admin', content: 'hi' }),
      { params: { id } }
    )
    expect(res.status).toBe(400)
  })

  it('rejects bad images and perf data', async () => {
    const id = await newChatId()

    const badImages = await addMessageRoute(
      jsonRequest(`http://localhost/api/chats/${id}/messages`, {
        role: 'user',
        content: 'hi',
        images: ['not-an-image'],
      }),
      { params: { id } }
    )
    expect(badImages.status).toBe(400)

    const badPerf = await addMessageRoute(
      jsonRequest(`http://localhost/api/chats/${id}/messages`, {
        role: 'assistant',
        content: '',
        perf: { tps: 'fast' },
      }),
      { params: { id } }
    )
    expect(badPerf.status).toBe(400)
  })

  it('returns 404 for a missing chat', async () => {
    const id = '11111111-1111-1111-1111-111111111111'
    const res = await addMessageRoute(
      jsonRequest(`http://localhost/api/chats/${id}/messages`, { role: 'user', content: 'hi' }),
      { params: { id } }
    )
    expect(res.status).toBe(404)
  })

  it('accepts an empty assistant placeholder', async () => {
    const id = await newChatId()
    const res = await addMessageRoute(
      jsonRequest(`http://localhost/api/chats/${id}/messages`, { role: 'assistant', content: '' }),
      { params: { id } }
    )
    expect(res.status).toBe(201)
  })
})
