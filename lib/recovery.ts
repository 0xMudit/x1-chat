export const RECOVERY_KEY = 'qqchat.recovery'
export const ACTIVE_CHAT_KEY = 'qqchat.active'
export const REPEAT_FAILURE_LIMIT = 2
export const FAILURE_WINDOW_MS = 10 * 60 * 1000
const MAX_TRACKED_CHATS = 20
const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

interface FailureEntry {
  count: number
  updatedAt: number
}

type FailureMap = Record<string, FailureEntry>

// Ephemeral tracking for temporary chats (never persisted) and storage-unavailable fallback.
const memoryFailures = new Map<string, FailureEntry>()

function isTempChat(chatId: string): boolean {
  return chatId.startsWith('temp-')
}

function isSafeChatId(chatId: string): boolean {
  return chatId.length > 0 && chatId.trim().length > 0 && !UNSAFE_KEYS.has(chatId)
}

function readStorage(key: string): string | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeStorage(key: string, value: string): boolean {
  try {
    if (typeof localStorage === 'undefined') return false
    localStorage.setItem(key, value)
    return true
  } catch {
    return false
  }
}

function removeStorage(key: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(key)
  } catch {
    // Storage unavailable.
  }
}

function readFailureMap(): FailureMap {
  const out: FailureMap = Object.create(null)
  const raw = readStorage(RECOVERY_KEY)
  if (!raw) return out
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return out
    for (const [id, entry] of Object.entries(parsed)) {
      if (!isSafeChatId(id) || typeof entry !== 'object' || entry === null || Array.isArray(entry)) continue
      const count = (entry as { count?: unknown }).count
      const updatedAt = (entry as { updatedAt?: unknown }).updatedAt
      if (typeof count === 'number' && Number.isInteger(count) && count > 0 && typeof updatedAt === 'number' && Number.isFinite(updatedAt)) {
        out[id] = { count, updatedAt }
      }
    }
    return out
  } catch {
    return Object.create(null)
  }
}

function writeFailureMap(map: FailureMap): boolean {
  const entries = Object.entries(map)
    .filter(([id]) => isSafeChatId(id))
    .sort((a, b) => b[1].updatedAt - a[1].updatedAt)
    .slice(0, MAX_TRACKED_CHATS)
  if (entries.length === 0) {
    removeStorage(RECOVERY_KEY)
    return true
  }
  const pruned: FailureMap = Object.create(null)
  for (const [id, entry] of entries) pruned[id] = entry
  return writeStorage(RECOVERY_KEY, JSON.stringify(pruned))
}

function nextEntry(prev: FailureEntry | undefined, now: number): FailureEntry {
  if (!prev) return { count: 1, updatedAt: now }
  if (prev.count >= REPEAT_FAILURE_LIMIT || now - prev.updatedAt <= FAILURE_WINDOW_MS) {
    return { count: prev.count + 1, updatedAt: now }
  }
  return { count: 1, updatedAt: now }
}

export function clearStoredActiveChat(onlyIfId?: string): void {
  if (!onlyIfId) {
    removeStorage(ACTIVE_CHAT_KEY)
    return
  }
  if (readStorage(ACTIVE_CHAT_KEY) === onlyIfId) {
    removeStorage(ACTIVE_CHAT_KEY)
  }
}

export function recordConversationFailure(
  chatId: string | null | undefined,
  now = Date.now(),
): { count: number; blocked: boolean } {
  if (!chatId || !isSafeChatId(chatId)) return { count: 0, blocked: false }

  let entry: FailureEntry
  if (isTempChat(chatId)) {
    entry = nextEntry(memoryFailures.get(chatId), now)
    memoryFailures.set(chatId, entry)
  } else {
    const map = readFailureMap()
    const prev = (Object.prototype.hasOwnProperty.call(map, chatId) ? map[chatId] : undefined) ?? memoryFailures.get(chatId)
    entry = nextEntry(prev, now)
    map[chatId] = entry
    if (writeFailureMap(map)) {
      memoryFailures.delete(chatId)
    } else {
      memoryFailures.set(chatId, entry)
    }
  }

  const blocked = entry.count >= REPEAT_FAILURE_LIMIT
  if (blocked && !isTempChat(chatId)) {
    clearStoredActiveChat(chatId)
  }
  return { count: entry.count, blocked }
}

export function isConversationBlocked(chatId: string | null | undefined): boolean {
  if (!chatId || !isSafeChatId(chatId)) return false
  const map = isTempChat(chatId) ? null : readFailureMap()
  const entry = map
    ? (Object.prototype.hasOwnProperty.call(map, chatId) ? map[chatId] : undefined) ?? memoryFailures.get(chatId)
    : memoryFailures.get(chatId)
  return !!entry && entry.count >= REPEAT_FAILURE_LIMIT
}

export function clearConversationFailure(chatId: string | null | undefined): void {
  if (!chatId || !isSafeChatId(chatId)) return
  memoryFailures.delete(chatId)
  if (isTempChat(chatId)) return
  const map = readFailureMap()
  if (Object.prototype.hasOwnProperty.call(map, chatId)) {
    delete map[chatId]
    writeFailureMap(map)
  }
}
