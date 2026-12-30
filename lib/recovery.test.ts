import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import {
  ACTIVE_CHAT_KEY,
  clearConversationFailure,
  clearStoredActiveChat,
  FAILURE_WINDOW_MS,
  isConversationBlocked,
  RECOVERY_KEY,
  REPEAT_FAILURE_LIMIT,
  recordConversationFailure,
} from './recovery'

function makeStorage(initial: Record<string, string> = {}) {
  const data = new Map<string, string>(Object.entries(initial))
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value) },
    removeItem: (key: string) => { data.delete(key) },
  }
}

beforeEach(() => {
  vi.stubGlobal('localStorage', makeStorage())
})

afterEach(() => {
  clearConversationFailure('chat-a')
  clearConversationFailure('chat-b')
  clearConversationFailure('temp-private')
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('blocks a conversation after repeated failures and clears qqchat.active', () => {
  const storage = makeStorage({ [ACTIVE_CHAT_KEY]: 'chat-a' })
  vi.stubGlobal('localStorage', storage)

  expect(recordConversationFailure('chat-a', 1_000)).toEqual({ count: 1, blocked: false })
  expect(isConversationBlocked('chat-a')).toBe(false)
  expect(storage.getItem(ACTIVE_CHAT_KEY)).toBe('chat-a')

  expect(recordConversationFailure('chat-a', 2_000)).toEqual({ count: REPEAT_FAILURE_LIMIT, blocked: true })
  expect(isConversationBlocked('chat-a')).toBe(true)
  expect(storage.getItem(ACTIVE_CHAT_KEY)).toBeNull()
})

it('keeps a different healthy conversation active when another conversation is blocked', () => {
  const storage = makeStorage({ [ACTIVE_CHAT_KEY]: 'chat-b' })
  vi.stubGlobal('localStorage', storage)

  recordConversationFailure('chat-a', 1_000)
  recordConversationFailure('chat-a', 2_000)

  expect(isConversationBlocked('chat-a')).toBe(true)
  expect(isConversationBlocked('chat-b')).toBe(false)
  expect(storage.getItem(ACTIVE_CHAT_KEY)).toBe('chat-b')
})

it('resets a stale single failure outside the window, but keeps blocked chats suppressed', () => {
  expect(recordConversationFailure('chat-a', 1_000)).toEqual({ count: 1, blocked: false })
  expect(recordConversationFailure('chat-a', 1_000 + FAILURE_WINDOW_MS + 1)).toEqual({ count: 1, blocked: false })
  expect(recordConversationFailure('chat-a', 1_000 + FAILURE_WINDOW_MS + 2)).toEqual({ count: 2, blocked: true })
  expect(recordConversationFailure('chat-a', 1_000 + FAILURE_WINDOW_MS * 10)).toEqual({ count: 3, blocked: true })
  expect(isConversationBlocked('chat-a')).toBe(true)

  clearConversationFailure('chat-a')
  expect(isConversationBlocked('chat-a')).toBe(false)
})

it('tracks temporary chat failures in memory without persisting them to localStorage', () => {
  const storage = makeStorage()
  vi.stubGlobal('localStorage', storage)

  expect(recordConversationFailure('temp-private', 1_000)).toEqual({ count: 1, blocked: false })
  expect(recordConversationFailure('temp-private', 2_000)).toEqual({ count: 2, blocked: true })
  expect(isConversationBlocked('temp-private')).toBe(true)
  expect(storage.getItem(RECOVERY_KEY)).toBeNull()

  clearConversationFailure('temp-private')
  expect(isConversationBlocked('temp-private')).toBe(false)
})

it('handles corrupted or throwing localStorage safely', () => {
  vi.stubGlobal('localStorage', makeStorage({ [RECOVERY_KEY]: '{broken', [ACTIVE_CHAT_KEY]: 'chat-a' }))
  expect(isConversationBlocked('chat-a')).toBe(false)
  expect(recordConversationFailure('chat-a', 1_000)).toEqual({ count: 1, blocked: false })

  clearStoredActiveChat('chat-b')
  expect(localStorage.getItem(ACTIVE_CHAT_KEY)).toBe('chat-a')
  clearStoredActiveChat('chat-a')
  expect(localStorage.getItem(ACTIVE_CHAT_KEY)).toBeNull()

  vi.stubGlobal('localStorage', {
    getItem: () => { throw new Error('denied') },
    setItem: () => { throw new Error('denied') },
    removeItem: () => { throw new Error('denied') },
  })
  expect(recordConversationFailure('chat-b', 1_000)).toEqual({ count: 1, blocked: false })
  expect(recordConversationFailure('chat-b', 2_000)).toEqual({ count: 2, blocked: true })
  expect(isConversationBlocked('chat-b')).toBe(true)
})

it('caps persisted failure records at 20 most recent entries', () => {
  const storage = makeStorage()
  vi.stubGlobal('localStorage', storage)

  for (let i = 0; i < 25; i++) {
    recordConversationFailure(`chat-${i}`, 1_000 + i)
  }

  const saved = JSON.parse(storage.getItem(RECOVERY_KEY) || '{}') as Record<string, unknown>
  expect(Object.keys(saved)).toHaveLength(20)
  expect(saved['chat-0']).toBeUndefined()
  expect(saved['chat-24']).toBeDefined()
})

it('ignores unsafe prototype keys and whitespace-only IDs', () => {
  const tampered = '{"__proto__":{"count":2,"updatedAt":1000},"constructor":{"count":2,"updatedAt":1000},"prototype":{"count":2,"updatedAt":1000},"   ":{"count":2,"updatedAt":1000}}'
  const storage = makeStorage({ [RECOVERY_KEY]: tampered, [ACTIVE_CHAT_KEY]: 'chat-a' })
  vi.stubGlobal('localStorage', storage)

  for (const unsafe of ['__proto__', 'constructor', 'prototype', '', '   ']) {
    expect(isConversationBlocked(unsafe)).toBe(false)
    expect(recordConversationFailure(unsafe, 1_000)).toEqual({ count: 0, blocked: false })
    expect(recordConversationFailure(unsafe, 2_000)).toEqual({ count: 0, blocked: false })
    clearConversationFailure(unsafe)
  }

  // Trigger a write and ensure tampered unsafe keys are dropped on persistence.
  expect(recordConversationFailure('chat-a', 3_000)).toEqual({ count: 1, blocked: false })
  const saved = JSON.parse(storage.getItem(RECOVERY_KEY) || '{}') as Record<string, unknown>
  expect(Object.keys(saved)).toEqual(['chat-a'])
  expect(Object.prototype.hasOwnProperty.call(saved, '__proto__')).toBe(false)
  expect(({} as Record<string, unknown>).count).toBeUndefined()
})
