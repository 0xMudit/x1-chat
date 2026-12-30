// Local SQLite storage for desktop use.
// DB file: data/x1chat.db (override with X1_DB_PATH).
// The API shapes match the old Neon layer so routes and client stay the same.

import { isValidImageList, isValidPerf } from './validate'
import Database from 'better-sqlite3'
import type { Chat, Message } from '@/types'
import path from 'path'
import fs from 'fs'

let db: Database.Database | null = null
let openPath: string | null = null

function resolveDbPath(): string {
  return process.env.X1_DB_PATH || path.join(process.cwd(), 'data', 'x1chat.db')
}

function getDb(): Database.Database {
  const target = resolveDbPath()
  if (db && openPath === target) return db
  if (db) {
    db.close()
    db = null
    openPath = null
  }

  if (target !== ':memory:') {
    fs.mkdirSync(path.dirname(target), { recursive: true })
  }

  const conn = new Database(target)
  conn.pragma('journal_mode = WAL')
  conn.pragma('foreign_keys = ON')
  conn.pragma('synchronous = NORMAL')
  conn.exec(`
    CREATE TABLE IF NOT EXISTS preferences (id INTEGER PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS chats (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      pinned INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      chat_id TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
      role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
      content TEXT NOT NULL DEFAULT '',
      images TEXT,
      stopped INTEGER NOT NULL DEFAULT 0,
      perf TEXT,
      created_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_messages_chat ON messages(chat_id, created_at);
  `)

  db = conn
  openPath = target
  return conn
}

export function closeDb(): void {
  if (db) {
    db.close()
    db = null
    openPath = null
  }
}

interface ChatRow {
  id: string
  title: string
  pinned: number
  created_at: number
}

interface MessageRow {
  id: string
  chat_id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  images: string | null
  stopped: number
  perf: string | null
  created_at: number
}

export interface LocalChat {
  id: string
  title: string
  pinned: boolean
  created_at: number
}

export interface LocalMessage {
  id: string
  chatId: string
  role: 'user' | 'assistant' | 'system'
  content: string
  images?: string[]
  stopped: boolean
  perf?: { tps: number; evalCount: number; promptTokens: number; totalMs: number }
  created_at: number
}

type Perf = { tps: number; evalCount: number; promptTokens: number; totalMs: number }

function mapChat(r: ChatRow): LocalChat {
  return { id: r.id, title: r.title, pinned: !!r.pinned, created_at: r.created_at }
}

function optionalJSON(raw: string | null,table:'preferences'|'messages',id:string|number) {
  if (!raw) return undefined
  try { return JSON.parse(raw) } catch { console.warn('Invalid JSON',table,id); return undefined }
}

function mapMessage(r: MessageRow): LocalMessage {
  const images = optionalJSON(r.images,'messages',r.id), perf = optionalJSON(r.perf,'messages',r.id)
  return {
    id: r.id,
    chatId: r.chat_id,
    role: r.role,
    content: r.content,
    images: isValidImageList(images) ? images : undefined,
    stopped: !!r.stopped,
    perf: isValidPerf(perf) ? perf : undefined,
    created_at: r.created_at,
  }
}

// ── Chats ──

export async function listChats(): Promise<LocalChat[]> {
  const rows = getDb()
    .prepare('SELECT id, title, pinned, created_at FROM chats ORDER BY created_at DESC, rowid DESC')
    .all() as ChatRow[]
  return rows.map(mapChat)
}

export async function getChat(id: string): Promise<LocalChat | null> {
  const row = getDb()
    .prepare('SELECT id, title, pinned, created_at FROM chats WHERE id = ?')
    .get(id) as ChatRow | undefined
  return row ? mapChat(row) : null
}

export async function createChat(title: string, pinned: boolean = false): Promise<LocalChat> {
  const id = crypto.randomUUID()
  const now = Date.now()
  getDb()
    .prepare('INSERT INTO chats (id, title, pinned, created_at) VALUES (?, ?, ?, ?)')
    .run(id, title, pinned ? 1 : 0, now)
  return { id, title, pinned, created_at: now }
}

export async function updateChat(
  id: string,
  patch: { title?: string; pinned?: boolean }
): Promise<LocalChat | null> {
  const sets: string[] = []
  const values: unknown[] = []

  if (patch.title !== undefined) {
    sets.push('title = ?')
    values.push(patch.title)
  }
  if (patch.pinned !== undefined) {
    sets.push('pinned = ?')
    values.push(patch.pinned ? 1 : 0)
  }

  const conn = getDb()
  if (sets.length > 0) {
    values.push(id)
    conn.prepare(`UPDATE chats SET ${sets.join(', ')} WHERE id = ?`).run(...values)
  }

  const row = conn
    .prepare('SELECT id, title, pinned, created_at FROM chats WHERE id = ?')
    .get(id) as ChatRow | undefined
  return row ? mapChat(row) : null
}

export async function deleteChat(id: string): Promise<void> {
  getDb().prepare('DELETE FROM chats WHERE id = ?').run(id)
}

// ── Messages ──

export async function listMessages(chatId: string): Promise<LocalMessage[]> {
  const rows = getDb()
    .prepare(
      `SELECT id, chat_id, role, content, images, stopped, perf, created_at
       FROM messages
       WHERE chat_id = ?
       ORDER BY created_at ASC, rowid ASC`
    )
    .all(chatId) as MessageRow[]
  return rows.map(mapMessage)
}

export async function addMessage(msg: {
  chatId: string
  role: 'user' | 'assistant' | 'system'
  content: string
  images?: string[]
  stopped?: boolean
  perf?: Perf
}): Promise<LocalMessage> {
  const conn = getDb()
  const chat = conn.prepare('SELECT 1 FROM chats WHERE id = ?').get(msg.chatId)
  if (!chat) throw new Error('Chat not found')

  const id = crypto.randomUUID()
  const now = Date.now()
  const imagesJson = msg.images ? JSON.stringify(msg.images) : null
  const perfJson = msg.perf ? JSON.stringify(msg.perf) : null

  conn
    .prepare(
      `INSERT INTO messages (id, chat_id, role, content, images, stopped, perf, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(id, msg.chatId, msg.role, msg.content, imagesJson, msg.stopped ? 1 : 0, perfJson, now)

  return {
    id,
    chatId: msg.chatId,
    role: msg.role,
    content: msg.content,
    images: msg.images,
    stopped: !!msg.stopped,
    perf: msg.perf,
    created_at: now,
  }
}

export async function updateMessage(
  id: string,
  patch: {
    content?: string
    stopped?: boolean
    perf?: Perf
  },
  chatId?: string
): Promise<boolean> {
  const sets: string[] = []
  const values: unknown[] = []

  if (patch.content !== undefined) {
    sets.push('content = ?')
    values.push(patch.content)
  }
  if (patch.stopped !== undefined) {
    sets.push('stopped = ?')
    values.push(patch.stopped ? 1 : 0)
  }
  if (patch.perf !== undefined) {
    sets.push('perf = ?')
    values.push(JSON.stringify(patch.perf))
  }

  if (sets.length === 0) return false

  values.push(id)
  let where = 'id = ?'
  if (chatId) {
    where += ' AND chat_id = ?'
    values.push(chatId)
  }

  const result = getDb()
    .prepare(`UPDATE messages SET ${sets.join(', ')} WHERE ${where}`)
    .run(...values)
  return result.changes > 0
}

export async function deleteMessages(chatId: string): Promise<void> {
  getDb().prepare('DELETE FROM messages WHERE chat_id = ?').run(chatId)
}


// Imports use fresh IDs and commit as one unit, including all message rows.
export function importChat(title: string, pinned: boolean, messages: Message[]): Chat {
  const conn = getDb()
  const id = crypto.randomUUID()
  const createdAt = Date.now()
  return conn.transaction(() => {
    conn.prepare('INSERT INTO chats (id, title, pinned, created_at) VALUES (?, ?, ?, ?)')
      .run(id, title, Number(pinned), createdAt)
    const insert = conn.prepare(
      'INSERT INTO messages (id, chat_id, role, content, images, stopped, perf, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    )
    const saved = messages.map(({ role, content, images, stopped, perf }) => {
      const messageId = crypto.randomUUID()
      insert.run(messageId, id, role, content, images ? JSON.stringify(images) : null,
        stopped ? 1 : 0, perf ? JSON.stringify(perf) : null, createdAt)
      return { id: messageId, role, content, images, stopped, perf }
    })
    return { id, title, pinned, createdAt, messages: saved }
  })()
}

export function readPreferences() {
  const row = getDb().prepare('SELECT value FROM preferences WHERE id=1').get() as {value: string} | undefined
  const parsed=optionalJSON(row?.value ?? null,'preferences',1)
  return parsed && typeof parsed==='object' && !Array.isArray(parsed)?parsed:{}
}

export function savePreferences(value: object) {
  getDb().prepare('INSERT OR REPLACE INTO preferences (id,value) VALUES (1,?)').run(JSON.stringify(value))
}

export function workspaceData(json?:string) {
  const conn=getDb()
  if(json!==undefined)conn.prepare('INSERT OR REPLACE INTO preferences (id,value) VALUES (2,?)').run(json)
  const raw=(conn.prepare('SELECT value FROM preferences WHERE id=2').get() as {value:string}|undefined)?.value ?? '{}'
  const parsed=optionalJSON(raw,'preferences',2)
  return parsed&&typeof parsed==='object'&&!Array.isArray(parsed)?raw:'{}'
}

export function restoreChats(chats: Pick<Chat,'title'|'messages'|'pinned'>[]) {
  return getDb().transaction(()=>chats.map(c=>importChat(c.title,c.pinned,c.messages)))()
}
