import Database from 'better-sqlite3'
import path from 'path'
import fs from 'fs'

const DB_PATH = path.join(process.cwd(), 'data', 'qqchat.db')
const SCHEMA_VERSION = 1

let db: Database.Database | null = null

export function getDb(): Database.Database {
  if (db) return db

  const dir = path.dirname(DB_PATH)
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })

  db = new Database(DB_PATH)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  db.pragma('synchronous = NORMAL')

  migrate(db)
  return db
}

function migrate(database: Database.Database) {
  const currentVersion = (database.prepare('PRAGMA user_version').get() as { user_version: number }).user_version

  if (currentVersion < 1) {
    database.exec(`
      CREATE TABLE IF NOT EXISTS chats (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        pinned INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY,
        chat_id TEXT NOT NULL,
        role TEXT NOT NULL CHECK(role IN ('user','assistant','system')),
        content TEXT NOT NULL DEFAULT '',
        images TEXT,
        stopped INTEGER NOT NULL DEFAULT 0,
        perf TEXT,
        created_at INTEGER NOT NULL,
        FOREIGN KEY (chat_id) REFERENCES chats(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_messages_chat ON messages(chat_id, created_at);

      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      INSERT OR IGNORE INTO settings (key, value) VALUES
        ('system', '""'),
        ('ctx', '4096'),
        ('predict', '-1'),
        ('temp', '0.7'),
        ('showPerf', 'true'),
        ('autoTitle', 'true'),
        ('selectedModel', '""'),
        ('theme', '"dark"');

      PRAGMA user_version = 1;
    `)
  }
}

// ── Chats ──
export interface DbChat {
  id: string
  title: string
  pinned: boolean
  createdAt: number
}

export function listChats(): DbChat[] {
  const rows = getDb().prepare('SELECT id, title, pinned, created_at FROM chats ORDER BY created_at DESC').all() as any[]
  return rows.map(r => ({ id: r.id, title: r.title, pinned: !!r.pinned, createdAt: r.created_at }))
}

export function getChat(id: string): DbChat | null {
  const r = getDb().prepare('SELECT id, title, pinned, created_at FROM chats WHERE id = ?').get(id) as any
  if (!r) return null
  return { id: r.id, title: r.title, pinned: !!r.pinned, createdAt: r.created_at }
}

export function createChat(chat: DbChat): void {
  getDb().prepare('INSERT INTO chats (id, title, pinned, created_at) VALUES (?, ?, ?, ?)')
    .run(chat.id, chat.title, chat.pinned ? 1 : 0, chat.createdAt)
}

export function updateChat(id: string, patch: Partial<DbChat>): void {
  const fields: string[] = []
  const values: any[] = []
  if (patch.title !== undefined) { fields.push('title = ?'); values.push(patch.title) }
  if (patch.pinned !== undefined) { fields.push('pinned = ?'); values.push(patch.pinned ? 1 : 0) }
  if (fields.length === 0) return
  values.push(id)
  getDb().prepare(`UPDATE chats SET ${fields.join(', ')} WHERE id = ?`).run(...values)
}

export function deleteChat(id: string): void {
  getDb().prepare('DELETE FROM chats WHERE id = ?').run(id)
}

// ── Messages ──
export interface DbMessage {
  id: string
  chatId: string
  role: 'user' | 'assistant' | 'system'
  content: string
  images?: string[]
  stopped?: boolean
  perf?: { tps: number; evalCount: number; promptTokens: number; totalMs: number }
  createdAt: number
}

export function listMessages(chatId: string): DbMessage[] {
  const rows = getDb().prepare('SELECT id, chat_id, role, content, images, stopped, perf, created_at FROM messages WHERE chat_id = ? ORDER BY created_at ASC').all(chatId) as any[]
  return rows.map(r => ({
    id: r.id,
    chatId: r.chat_id,
    role: r.role,
    content: r.content,
    images: r.images ? JSON.parse(r.images) : undefined,
    stopped: !!r.stopped,
    perf: r.perf ? JSON.parse(r.perf) : undefined,
    createdAt: r.created_at,
  }))
}

export function addMessage(msg: DbMessage): void {
  getDb().prepare('INSERT INTO messages (id, chat_id, role, content, images, stopped, perf, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(msg.id, msg.chatId, msg.role, msg.content,
      msg.images ? JSON.stringify(msg.images) : null,
      msg.stopped ? 1 : 0,
      msg.perf ? JSON.stringify(msg.perf) : null,
      msg.createdAt)
}

export function updateMessage(id: string, patch: Partial<DbMessage>): void {
  const fields: string[] = []
  const values: any[] = []
  if (patch.content !== undefined) { fields.push('content = ?'); values.push(patch.content) }
  if (patch.images !== undefined) { fields.push('images = ?'); values.push(patch.images ? JSON.stringify(patch.images) : null) }
  if (patch.stopped !== undefined) { fields.push('stopped = ?'); values.push(patch.stopped ? 1 : 0) }
  if (patch.perf !== undefined) { fields.push('perf = ?'); values.push(patch.perf ? JSON.stringify(patch.perf) : null) }
  if (fields.length === 0) return
  values.push(id)
  getDb().prepare(`UPDATE messages SET ${fields.join(', ')} WHERE id = ?`).run(...values)
}

export function deleteMessages(chatId: string): void {
  getDb().prepare('DELETE FROM messages WHERE chat_id = ?').run(chatId)
}

// ── Settings ──
export function getSetting(key: string): any {
  const r = getDb().prepare('SELECT value FROM settings WHERE key = ?').get(key) as any
  return r ? JSON.parse(r.value) : null
}

export function setSetting(key: string, value: any): void {
  getDb().prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = ?')
    .run(key, JSON.stringify(value), JSON.stringify(value))
}

export function getAllSettings(): Record<string, any> {
  const rows = getDb().prepare('SELECT key, value FROM settings').all() as any[]
  return Object.fromEntries(rows.map(r => [r.key, JSON.parse(r.value)]))
}

export function closeDb(): void {
  if (db) { db.close(); db = null }
}