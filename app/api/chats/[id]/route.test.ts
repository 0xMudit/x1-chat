import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { GET, PUT, DELETE } from '@/app/api/chats/[id]/route'
import { addMessage, closeDb, createChat, listMessages } from '@/lib/db'
import { MAX_TITLE_LEN } from '@/lib/validate'

const MISSING_ID = '11111111-1111-1111-1111-111111111111'

let dir: string

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'x1chat-single-chat-'))
  process.env.X1_DB_PATH = path.join(dir, 'test.db')
  closeDb()
})

afterEach(() => {
  closeDb()
  delete process.env.X1_DB_PATH
  fs.rmSync(dir, { recursive: true, force: true })
})

function putRequest(id: string, body: string) {
  return new Request(`http://localhost/api/chats/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body,
  })
}

function getRequest(id: string) {
  return new Request(`http://localhost/api/chats/${id}`, { method: 'GET' })
}

function deleteRequest(id: string) {
  return new Request(`http://localhost/api/chats/${id}`, { method: 'DELETE' })
}

describe('GET /api/chats/[id]', () => {
  it('rejects an invalid UUID', async () => {
    for (const id of ['not-a-uuid', '12345']) {
      const res = await GET(getRequest(id), { params: Promise.resolve({ id }) })
      expect(res.status).toBe(400)
      expect(await res.json()).toEqual({ error: 'Invalid chat id' })
    }
  })

  it('returns 404 for a missing chat', async () => {
    const res = await GET(getRequest(MISSING_ID), { params: Promise.resolve({ id: MISSING_ID }) })
    expect(res.status).toBe(404)
    expect(await res.json()).toEqual({ error: 'Chat not found' })
  })

  it('returns an existing chat', async () => {
    const created = await createChat('Sample chat', true)
    const res = await GET(getRequest(created.id), { params: Promise.resolve({ id: created.id }) })
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual(created)
  })
})

describe('PUT /api/chats/[id]', () => {
  it('rejects an invalid UUID', async () => {
    const res = await PUT(putRequest('bad-id', JSON.stringify({ title: 'Updated' })), {
      params: Promise.resolve({ id: 'bad-id' }),
    })
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: 'Invalid chat id' })
  })

  it('rejects invalid JSON', async () => {
    const created = await createChat('Original')
    const res = await PUT(putRequest(created.id, '{not json'), { params: Promise.resolve({ id: created.id }) })
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: 'Invalid JSON' })
  })

  it('rejects invalid title values', async () => {
    const created = await createChat('Original', false)
    for (const title of ['', '   ', 42, null, 'a'.repeat(MAX_TITLE_LEN + 1)]) {
      const res = await PUT(putRequest(created.id, JSON.stringify({ title })), {
        params: Promise.resolve({ id: created.id }),
      })
      expect(res.status).toBe(400)
      expect(await res.json()).toEqual({ error: `Invalid title (max ${MAX_TITLE_LEN} chars)` })
    }
    expect(await (await GET(getRequest(created.id), { params: Promise.resolve({ id: created.id }) })).json()).toEqual(created)
  })

  it('rejects non-boolean pinned values', async () => {
    const created = await createChat('Original', false)
    for (const pinned of ['yes', 1, null, {}]) {
      const res = await PUT(putRequest(created.id, JSON.stringify({ pinned })), {
        params: Promise.resolve({ id: created.id }),
      })
      expect(res.status).toBe(400)
      expect(await res.json()).toEqual({ error: 'pinned must be a boolean' })
    }
    expect(await (await GET(getRequest(created.id), { params: Promise.resolve({ id: created.id }) })).json()).toEqual(created)
  })

  it('returns 404 for a missing chat with a valid body', async () => {
    const res = await PUT(putRequest(MISSING_ID, JSON.stringify({ title: 'Updated' })), {
      params: Promise.resolve({ id: MISSING_ID }),
    })
    expect(res.status).toBe(404)
    expect(await res.json()).toEqual({ error: 'Chat not found' })
  })

  it('updates only title or only pinned while preserving the other fields', async () => {
    const created = await createChat('Initial', false)

    const titleRes = await PUT(putRequest(created.id, JSON.stringify({ title: 'Renamed' })), {
      params: Promise.resolve({ id: created.id }),
    })
    expect(titleRes.status).toBe(200)
    expect(await titleRes.json()).toEqual({ ...created, title: 'Renamed' })

    const pinRes = await PUT(putRequest(created.id, JSON.stringify({ pinned: true })), {
      params: Promise.resolve({ id: created.id }),
    })
    expect(pinRes.status).toBe(200)
    expect(await pinRes.json()).toEqual({ ...created, title: 'Renamed', pinned: true })
  })

  it('accepts a max-length title and ignores disallowed extra fields across reopen', async () => {
    const created = await createChat('Initial', false)
    const maxTitle = 't'.repeat(MAX_TITLE_LEN)
    const body = JSON.stringify({
      id: MISSING_ID,
      created_at: 1,
      messages: [{ role: 'user', content: 'injected' }],
      extra: 'ignored',
      title: maxTitle,
      pinned: true,
    })

    const res = await PUT(putRequest(created.id, body), { params: Promise.resolve({ id: created.id }) })
    expect(res.status).toBe(200)
    const updated = await res.json()
    expect(updated).toEqual({
      id: created.id,
      title: maxTitle,
      pinned: true,
      created_at: created.created_at,
    })

    closeDb()
    expect(await (await GET(getRequest(created.id), { params: Promise.resolve({ id: created.id }) })).json()).toEqual(updated)
    expect(await listMessages(created.id)).toEqual([])
  })

  it('leaves fields unchanged when body is an empty object', async () => {
    const created = await createChat('Unchanged', true)
    const res = await PUT(putRequest(created.id, JSON.stringify({})), { params: Promise.resolve({ id: created.id }) })
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual(created)
  })
})

describe('DELETE /api/chats/[id]', () => {
  it('rejects an invalid UUID', async () => {
    const res = await DELETE(deleteRequest('bad-id'), { params: Promise.resolve({ id: 'bad-id' }) })
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: 'Invalid chat id' })
  })

  it('deletes a chat and cascades to its messages without touching other chats', async () => {
    const target = await createChat('To delete')
    const keeper = await createChat('Keep me')
    await addMessage({ chatId: target.id, role: 'user', content: 'Target message' })
    await addMessage({ chatId: target.id, role: 'assistant', content: 'Target reply' })
    await addMessage({ chatId: keeper.id, role: 'user', content: 'Keeper message' })

    const res = await DELETE(deleteRequest(target.id), { params: Promise.resolve({ id: target.id }) })
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ deleted: true })

    closeDb()
    expect((await GET(getRequest(target.id), { params: Promise.resolve({ id: target.id }) })).status).toBe(404)
    expect(await listMessages(target.id)).toEqual([])

    expect((await GET(getRequest(keeper.id), { params: Promise.resolve({ id: keeper.id }) })).status).toBe(200)
    expect((await listMessages(keeper.id)).map(m => m.content)).toEqual(['Keeper message'])
  })

  it('returns { deleted: true } when deleting a valid UUID that does not exist', async () => {
    const res = await DELETE(deleteRequest(MISSING_ID), { params: Promise.resolve({ id: MISSING_ID }) })
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ deleted: true })
  })
})
