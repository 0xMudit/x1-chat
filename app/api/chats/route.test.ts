import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { GET as preferences, PUT as savePreferences } from '@/app/api/preferences/route'
import { closeDb, listMessages } from '@/lib/db'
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
      { params: Promise.resolve({ id }) }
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
      { params: Promise.resolve({ id }) }
    )
    expect(badImages.status).toBe(400)

    const badPerf = await addMessageRoute(
      jsonRequest(`http://localhost/api/chats/${id}/messages`, {
        role: 'assistant',
        content: '',
        perf: { tps: 'fast' },
      }),
      { params: Promise.resolve({ id }) }
    )
    expect(badPerf.status).toBe(400)
  })

  it('returns 404 for a missing chat', async () => {
    const id = '11111111-1111-1111-1111-111111111111'
    const res = await addMessageRoute(
      jsonRequest(`http://localhost/api/chats/${id}/messages`, { role: 'user', content: 'hi' }),
      { params: Promise.resolve({ id }) }
    )
    expect(res.status).toBe(404)
  })

  it('accepts an empty assistant placeholder', async () => {
    const id = await newChatId()
    const res = await addMessageRoute(
      jsonRequest(`http://localhost/api/chats/${id}/messages`, { role: 'assistant', content: '' }),
      { params: Promise.resolve({ id }) }
    )
    expect(res.status).toBe(201)
  })
})

it('imports a chat with fresh IDs and preserves the full message sequence on disk', async () => {
  const messages = [
    { id: 'old-1', role: 'user', content: 'Question', images: ['data:image/png;base64,QQ=='] },
    { id: 'old-2', role: 'assistant', content: 'Answer', stopped: true },
  ]
  const result = await createChatRoute(jsonRequest('http://localhost/api/chats', { title: 'Imported', pinned: true, messages }))
  expect(result.status).toBe(201)
  const chat = await result.json()
  expect(chat.messages[0].id).not.toBe('old-1')
  closeDb()
  const saved = await listMessages(chat.id)
  expect(saved.map(m => m.content)).toEqual(['Question', 'Answer'])
  expect(saved[0].images).toEqual(messages[0].images)
  expect(saved[1].stopped).toBe(true)
})

it('rejects an invalid import before creating any chat', async () => {
  const res = await createChatRoute(jsonRequest('http://localhost/api/chats', {
    title: 'Invalid import', messages: [{ role: 'user', content: 'Hi' }, { role: 'bad', content: 42 }],
  }))
  expect(res.status).toBe(400)
  expect(await (await listChatsRoute()).json()).toEqual([])
})

it('retains theme and preferences across database reopen and rejects invalid settings', async () => {
  const data = { theme: 'light', settings: { ctx: 4096, system: 'Be concise', predict: 40, temp: 0.5, showPerf: true, autoTitle: false } }
  expect((await savePreferences(jsonRequest('http://localhost/api/preferences', data))).status).toBe(200)
  closeDb()
  expect((await savePreferences(jsonRequest('http://localhost/api/preferences', { ...data, theme: 'bad' }))).status).toBe(400)
  expect(await preferences().json()).toEqual({ ...data, settings: { ...data.settings, sidebarCollapsed: false } })
})

it('restores the collapsed sidebar and rejects non-boolean sidebar state', async () => {
  const url = 'http://localhost/api/preferences'
  const settings = { ctx: 4096, system: '', predict: -1, temp: 0.7, showPerf: true, autoTitle: true, sidebarCollapsed: true }
  const data = { theme: 'dark', settings }
  expect((await savePreferences(jsonRequest(url, data))).status).toBe(200)
  closeDb()
  const invalid = { ...data, settings: { ...settings, sidebarCollapsed: 'false' } }
  expect((await savePreferences(jsonRequest(url, invalid))).status).toBe(400)
  expect(await preferences().json()).toEqual(data)
})
