// Neon PostgreSQL database layer - lazy initialization
// DATABASE_URL is read on first query, not at import time

let sql: any = null
let dbInitialized = false

async function getSql() {
  if (!sql) {
    const { neon } = await import('@neondatabase/serverless')
    const connectionString = process.env.DATABASE_URL
    if (!connectionString) {
      throw new Error(
        'DATABASE_URL not found. Create .env.local from .env.local.example and add your Neon connection string.'
      )
    }
    sql = neon(connectionString)
  }
  return sql
}

async function ensureInitialized(): Promise<void> {
  if (dbInitialized) return
  const s = await getSql()
  await s`
    CREATE TABLE IF NOT EXISTS chats (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      title TEXT NOT NULL,
      pinned BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS messages (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      chat_id UUID NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
      role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
      content TEXT NOT NULL DEFAULT '',
      images TEXT,
      stopped BOOLEAN NOT NULL DEFAULT FALSE,
      perf JSONB,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_messages_chat_id ON messages(chat_id, created_at);
  `
  dbInitialized = true
}

export async function listChats() {
  await ensureInitialized()
  const s = await getSql()
  const result = await s`
    SELECT id, title, pinned, created_at
    FROM chats
    ORDER BY created_at DESC
  `
  return result.map((r: any) => ({
    id: r.id,
    title: r.title,
    pinned: r.pinned,
    created_at: r.created_at ? new Date(r.created_at).getTime() : Date.now(),
  }))
}

export async function getChat(id: string) {
  await ensureInitialized()
  const s = await getSql()
  const result = await s`
    SELECT id, title, pinned, created_at
    FROM chats
    WHERE id = ${id}::uuid
    LIMIT 1
  `
  if (result.length === 0) return null
  const r = result[0]
  return {
    id: r.id,
    title: r.title,
    pinned: r.pinned,
    created_at: r.created_at ? new Date(r.created_at).getTime() : Date.now(),
  }
}

export async function createChat(title: string, pinned: boolean = false) {
  await ensureInitialized()
  const s = await getSql()
  const result = await s`
    INSERT INTO chats (title, pinned, created_at)
    VALUES (${title}, ${pinned}, NOW())
    RETURNING id, title, pinned, created_at
  `
  const r = result[0]
  return {
    id: r.id,
    title: r.title,
    pinned: r.pinned,
    created_at: r.created_at ? new Date(r.created_at).getTime() : Date.now(),
  }
}

export async function updateChat(id: string, patch: { title?: string; pinned?: boolean }) {
  await ensureInitialized()
  const s = await getSql()
  const sets: string[] = []
  const values: any[] = []
  let valIdx = 1

  if (patch.title !== undefined) {
    sets.push(`title = $${valIdx}`)
    values.push(patch.title)
    valIdx++
  }
  if (patch.pinned !== undefined) {
    sets.push(`pinned = $${valIdx}`)
    values.push(patch.pinned)
    valIdx++
  }

  if (sets.length === 0) {
    return getChat(id)
  }

  values.push(id)

  const setClause = sets.join(',')

  const result = await s`
    UPDATE chats
    SET ${sql.unsafe ? sql.unsafe(setClause) : setClause}
    WHERE id = ${id}::uuid
    RETURNING id, title, pinned, created_at
  `
  const r = result[0]
  return {
    id: r.id,
    title: r.title,
    pinned: r.pinned,
    created_at: r.created_at ? new Date(r.created_at).getTime() : Date.now(),
  }
}

export async function deleteChat(id: string): Promise<void> {
  await ensureInitialized()
  const s = await getSql()
  await s`DELETE FROM chats WHERE id = ${id}::uuid`
}

export async function listMessages(chatId: string) {
  await ensureInitialized()
  const s = await getSql()
  const result = await s`
    SELECT id, chat_id, role, content, images, stopped, perf, created_at
    FROM messages
    WHERE chat_id = ${chatId}::uuid
    ORDER BY created_at ASC
  `
  return result.map((r: any) => ({
    id: r.id,
    chatId: r.chat_id,
    role: r.role,
    content: r.content,
    images: r.images,
    stopped: r.stopped,
    perf: r.perf ? JSON.parse(r.perf) : undefined,
    created_at: r.created_at ? new Date(r.created_at).getTime() : Date.now(),
  }))
}

export async function addMessage(msg: {
  chatId: string
  role: 'user' | 'assistant' | 'system'
  content: string
  images?: string[]
  stopped?: boolean
  perf?: { tps: number; evalCount: number; promptTokens: number; totalMs: number }
}) {
  await ensureInitialized()
  const s = await getSql()
  const id = crypto.randomUUID()

  const imagesJson = msg.images ? JSON.stringify(msg.images) : null
  const perfJson = msg.perf ? JSON.stringify(msg.perf) : null

  const result = await s`
    INSERT INTO messages (id, chat_id, role, content, images, stopped, perf, created_at)
    VALUES (${id}::uuid, ${msg.chatId}::uuid, ${msg.role}, ${msg.content}, ${imagesJson}, ${msg.stopped ?? false}, ${perfJson}, NOW())
    RETURNING id, chat_id, role, content, images, stopped, perf, created_at
  `
  const r = result[0]
  return {
    id: r.id,
    chatId: r.chat_id,
    role: r.role,
    content: r.content,
    images: r.images,
    stopped: r.stopped,
    perf: r.perf ? JSON.parse(r.perf) : undefined,
    created_at: r.created_at ? new Date(r.created_at).getTime() : Date.now(),
  }
}

export async function updateMessage(
  id: string,
  patch: {
    content?: string
    stopped?: boolean
    perf?: { tps: number; evalCount: number; promptTokens: number; totalMs: number }
  },
  chatId?: string
): Promise<boolean> {
  await ensureInitialized()
  const s = await getSql()

  const content = patch.content !== undefined ? patch.content : null
  const stopped = patch.stopped !== undefined ? patch.stopped : null
  const perf = patch.perf !== undefined ? JSON.stringify(patch.perf) : null

  const result = chatId
    ? await s`
        UPDATE messages
        SET content = COALESCE(${content}::text, content),
            stopped = COALESCE(${stopped}::boolean, stopped),
            perf = COALESCE(${perf}::jsonb, perf)
        WHERE id = ${id}::uuid AND chat_id = ${chatId}::uuid
        RETURNING id
      `
    : await s`
        UPDATE messages
        SET content = COALESCE(${content}::text, content),
            stopped = COALESCE(${stopped}::boolean, stopped),
            perf = COALESCE(${perf}::jsonb, perf)
        WHERE id = ${id}::uuid
        RETURNING id
      `

  return result.length > 0
}

export async function deleteMessages(chatId: string): Promise<void> {
  await ensureInitialized()
  const s = await getSql()
  await s`DELETE FROM messages WHERE chat_id = ${chatId}::uuid`
}