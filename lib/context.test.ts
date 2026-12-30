import { describe, it, expect } from 'vitest'
import { buildContextWindow, messageTokens, replyReserve } from '@/lib/context'
import type { Message } from '@/types'

const msg = (role: Message['role'], content: string, images?: string[]): Message => ({
  role,
  content,
  ...(images ? { images } : {}),
})

const chunk = (n: number) => 'a'.repeat(n * 4) // n tokens by the 4-chars estimate

describe('messageTokens', () => {
  it('uses about 4 chars per token', () => {
    expect(messageTokens(msg('user', 'abcd'))).toBe(1)
  })

  it('adds 256 tokens per image by default', () => {
    expect(messageTokens(msg('user', 'abcd', ['x', 'y']))).toBe(1 + 512)
  })
})

describe('replyReserve', () => {
  it('uses num_predict when it is positive', () => {
    expect(replyReserve(4096, 500)).toBe(500)
  })

  it('uses a quarter of ctx when num_predict is -1, capped at 1024', () => {
    expect(replyReserve(4096, -1)).toBe(1024)
    expect(replyReserve(2048, -1)).toBe(512)
  })

  it('keeps at least 256 tokens', () => {
    expect(replyReserve(512, -1)).toBe(256)
  })
})

describe('buildContextWindow', () => {
  it('keeps an image-only question when the text is empty', () => {
    const photo = msg('user', '', ['data:image/png;base64,AAAA'])
    expect(buildContextWindow([msg('assistant', ''), photo], { ctx: 4096, reserve: 512 })).toEqual([photo])
  })

  it('keeps all messages that fit', () => {
    const out = buildContextWindow([msg('user', chunk(10)), msg('assistant', chunk(10))], {
      ctx: 100,
      reserve: 20,
    })
    expect(out).toHaveLength(2)
  })

  it('drops the oldest messages when over budget', () => {
    const out = buildContextWindow(
      [msg('user', chunk(100)), msg('assistant', chunk(100)), msg('user', chunk(100))],
      { ctx: 300, reserve: 100 }
    )
    expect(out).toHaveLength(2)
    expect(out[0].content).toBe(chunk(100))
    expect(out[1].content).toBe(chunk(100))
  })

  it('puts the system prompt first and trims it', () => {
    const out = buildContextWindow([msg('user', 'hi')], {
      ctx: 1000,
      reserve: 100,
      system: '  be nice  ',
    })
    expect(out[0].role).toBe('system')
    expect(out[0].content).toBe('be nice')
    expect(out[1].content).toBe('hi')
  })

  it('omits an empty system prompt', () => {
    const out = buildContextWindow([msg('user', 'hi')], {
      ctx: 1000,
      reserve: 100,
      system: '   ',
    })
    expect(out.every((m) => m.role !== 'system')).toBe(true)
  })

  it('always keeps the newest message, even when it alone is over budget', () => {
    const out = buildContextWindow([msg('user', chunk(500))], { ctx: 100, reserve: 50 })
    expect(out).toHaveLength(1)
    expect(out[0].content).toBe(chunk(500))
  })

  it('filters out empty content and stray system messages', () => {
    const out = buildContextWindow(
      [msg('system', 'ignored'), msg('user', ''), msg('user', 'hello')],
      { ctx: 1000, reserve: 100 }
    )
    expect(out).toHaveLength(1)
    expect(out[0].content).toBe('hello')
  })
})
