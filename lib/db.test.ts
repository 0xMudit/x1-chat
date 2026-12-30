import Database from 'better-sqlite3'
import {readPreferences,workspaceData} from '@/lib/db'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  closeDb,
  createChat,
  getChat,
  listChats,
  updateChat,
  deleteChat,
  addMessage,
  listMessages,
  updateMessage,
} from '@/lib/db'

let dir: string

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'x1chat-test-'))
  process.env.X1_DB_PATH = path.join(dir, 'test.db')
  closeDb()
})

afterEach(() => {
  closeDb()
  delete process.env.X1_DB_PATH
  fs.rmSync(dir, { recursive: true, force: true })
})

it('recovers optional fields without modifying or logging damaged content',async()=>{
  const chat=await createChat('Example')
  await addMessage({chatId:chat.id,role:'user',content:'visible'})
  const db=new Database(process.env.X1_DB_PATH!)
  const warning=vi.spyOn(console,'warn').mockImplementation(()=>{})
  try{
    const broken='{PRIVATE_DATA'
    db.prepare('UPDATE messages SET images=?,perf=?').run(broken,broken)
    db.prepare('INSERT OR REPLACE INTO preferences (id,value) VALUES(1,?),(2,?)').run(broken,broken)
    expect((await listMessages(chat.id))[0]).toMatchObject({content:'visible',images:undefined,perf:undefined})
    expect(readPreferences()).toEqual({})
    expect(workspaceData()).toBe('{}')
    expect(warning).toHaveBeenCalledTimes(4)
    expect(JSON.stringify(warning.mock.calls)).not.toContain('PRIVATE_DATA')
    expect(db.prepare('SELECT value FROM preferences WHERE id=2').get()).toEqual({value:broken})
  }finally{db.close();warning.mockRestore()}
})

describe('chats', () => {
  it('creates, reads, updates and lists chats', async () => {
    const a = await createChat('First')
    const b = await createChat('Second', true)

    expect(await getChat(a.id)).toMatchObject({ id: a.id, title: 'First', pinned: false })
    expect((await listChats()).map((c) => c.id)).toEqual([b.id, a.id])

    const renamed = await updateChat(a.id, { title: 'Renamed', pinned: true })
    expect(renamed).toMatchObject({ title: 'Renamed', pinned: true })
    expect(await getChat('missing')).toBeNull()
    expect(await updateChat('missing', { title: 'x' })).toBeNull()
  })

  it('deletes a chat and its messages', async () => {
    const chat = await createChat('To delete')
    await addMessage({ chatId: chat.id, role: 'user', content: 'hi' })
    await deleteChat(chat.id)
    expect(await listMessages(chat.id)).toEqual([])
  })
})

describe('messages', () => {
  it('keeps insertion order even when timestamps are equal', async () => {
    const chat = await createChat('Order')
    await addMessage({ chatId: chat.id, role: 'user', content: 'first' })
    await addMessage({ chatId: chat.id, role: 'assistant', content: 'second' })
    const msgs = await listMessages(chat.id)
    expect(msgs.map((m) => m.content)).toEqual(['first', 'second'])
  })

  it('rejects a message for a missing chat', async () => {
    await expect(
      addMessage({ chatId: 'not-a-chat', role: 'user', content: 'hi' })
    ).rejects.toThrow('Chat not found')
  })

  it('updates only the given fields and checks the chat id', async () => {
    const chat = await createChat('Updates')
    const other = await createChat('Other')
    const msg = await addMessage({ chatId: chat.id, role: 'assistant', content: '' })

    expect(await updateMessage(msg.id, { content: 'hello' }, chat.id)).toBe(true)
    expect(await updateMessage(msg.id, { content: 'wrong chat' }, other.id)).toBe(false)
    expect(
      await updateMessage(
        msg.id,
        { stopped: true, perf: { tps: 5, evalCount: 2, promptTokens: 1, totalMs: 100 } },
        chat.id
      )
    ).toBe(true)

    const [saved] = await listMessages(chat.id)
    expect(saved).toMatchObject({
      content: 'hello',
      stopped: true,
      perf: { tps: 5, evalCount: 2, promptTokens: 1, totalMs: 100 },
    })
  })

  it('stores and parses image arrays', async () => {
    const chat = await createChat('Images')
    await addMessage({
      chatId: chat.id,
      role: 'user',
      content: 'look',
      images: ['data:image/png;base64,AAAA'],
    })
    const [saved] = await listMessages(chat.id)
    expect(saved.images).toEqual(['data:image/png;base64,AAAA'])
  })
})
