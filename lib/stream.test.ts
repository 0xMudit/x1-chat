import { describe, expect, it } from 'vitest'
import { NdjsonStreamParser, extractStreamPerf, type StreamEvent } from './stream'

function decodeChunks(chunks: Uint8Array[]): StreamEvent[] {
  const decoder = new TextDecoder()
  const parser = new NdjsonStreamParser()
  const events: StreamEvent[] = []
  for (const chunk of chunks) {
    events.push(...parser.push(decoder.decode(chunk, { stream: true })))
  }
  events.push(...parser.push(decoder.decode()))
  events.push(...parser.flush())
  return events
}

describe('NdjsonStreamParser', () => {
  it('reassembles lines split across multiple chunks', () => {
    const parser = new NdjsonStreamParser()

    expect(parser.push('{"message":{"con')).toEqual([])
    expect(parser.push('tent":"Hel')).toEqual([])
    expect(parser.push('lo "},"done":false}\n{"message":{"con')).toEqual([
      { message: { content: 'Hello ' }, done: false },
    ])
    expect(parser.push('tent":"world"},"done":true}\n')).toEqual([
      { message: { content: 'world' }, done: true },
    ])
    expect(parser.flush()).toEqual([])
  })

  it('preserves multi-byte UTF-8 characters split across byte chunks', () => {
    const encoder = new TextEncoder()
    const payload = [
      JSON.stringify({ message: { content: '你好 ' }, done: false }),
      JSON.stringify({ message: { content: '🚀 café' }, done: true }),
    ].join('\n') + '\n'
    const bytes = encoder.encode(payload)

    // Split inside the 3-byte CJK character "你" and inside the 4-byte emoji "🚀".
    const cjkStart = bytes.indexOf(encoder.encode('你')[0])
    const emojiStart = bytes.indexOf(encoder.encode('🚀')[0])

    const chunks = [
      bytes.slice(0, cjkStart + 1),
      bytes.slice(cjkStart + 1, emojiStart + 2),
      bytes.slice(emojiStart + 2),
    ]

    const events = decodeChunks(chunks)
    expect(events).toEqual([
      { message: { content: '你好 ' }, done: false },
      { message: { content: '🚀 café' }, done: true },
    ])
    expect(events.map(e => e.message?.content ?? '').join('')).toBe('你好 🚀 café')
  })

  it('emits multiple events from a single chunk', () => {
    const parser = new NdjsonStreamParser()
    const chunk = [
      JSON.stringify({ message: { content: 'one ' }, done: false }),
      JSON.stringify({ message: { content: 'two ' }, done: false }),
      JSON.stringify({ message: { content: 'three' }, done: true }),
    ].join('\n') + '\n'

    expect(parser.push(chunk)).toEqual([
      { message: { content: 'one ' }, done: false },
      { message: { content: 'two ' }, done: false },
      { message: { content: 'three' }, done: true },
    ])
  })

  it('handles CRLF line endings (including split across chunks) and empty/whitespace lines', () => {
    const parser = new NdjsonStreamParser()

    expect(parser.push('\r\n   \r\n\t\n{"message":{"content":"a"},"done":false}\r')).toEqual([])
    expect(parser.push('\n\r\n{"message":{"content":"b"},"done":true}\r\n  \r\n')).toEqual([
      { message: { content: 'a' }, done: false },
      { message: { content: 'b' }, done: true },
    ])
    expect(parser.flush()).toEqual([])
  })

  it('skips malformed JSON lines between valid events', () => {
    const parser = new NdjsonStreamParser()
    const chunk = [
      'not json',
      '{"message":{"content":"first"},"done":false}',
      '{truncated',
      '{"message":{"content":"second"},"done":true}',
      'trailing{bad',
    ].join('\n')

    expect(parser.push(chunk)).toEqual([
      { message: { content: 'first' }, done: false },
      { message: { content: 'second' }, done: true },
    ])
    expect(parser.flush()).toEqual([])
  })

  it('skips non-object JSON primitives, null, and arrays', () => {
    const parser = new NdjsonStreamParser()
    const chunk = [
      'null',
      'true',
      'false',
      '42',
      '"hello"',
      '[1,2,3]',
      '{"message":{"content":"ok"},"done":true}',
    ].join('\n') + '\n'

    expect(parser.push(chunk)).toEqual([
      { message: { content: 'ok' }, done: true },
    ])
  })

  it('flushes a trailing valid line without a newline and is idempotent on repeat flush', () => {
    const parser = new NdjsonStreamParser()

    expect(parser.push('{"message":{"content":"partial"},"done":false}\n{"message":{"content":"end"},"done":true}')).toEqual([
      { message: { content: 'partial' }, done: false },
    ])
    expect(parser.flush()).toEqual([
      { message: { content: 'end' }, done: true },
    ])
    expect(parser.flush()).toEqual([])
  })

  it('preserves error events, cached flags, and all usage/perf/extra fields', () => {
    const parser = new NdjsonStreamParser()
    const finalEvent = {
      message: { content: '' },
      done: true,
      cached: true,
      eval_count: 12,
      eval_duration: 2_000_000_000,
      prompt_eval_count: 25,
      prompt_eval_duration: 100_000_000,
      total_duration: 2_100_000_000,
      load_duration: 50_000_000,
      custom_field: { nested: 'kept' },
    }
    const chunk = [
      JSON.stringify({ error: 'Model crashed' }),
      JSON.stringify(finalEvent),
    ].join('\n')

    expect(parser.push(chunk)).toEqual([{ error: 'Model crashed' }])
    expect(parser.flush()).toEqual([finalEvent])
  })

  it('flushes a trailing error event without a newline instead of swallowing it', () => {
    const parser = new NdjsonStreamParser()

    expect(parser.push('{"error":"Disk full"}')).toEqual([])
    expect(parser.flush()).toEqual([{ error: 'Disk full' }])
  })

  it('handles a synthetic stream that never sends done', () => {
    const encoder = new TextEncoder()
    const events = decodeChunks([
      encoder.encode('{"message":{"content":"Half "},"done":false}\n'),
      encoder.encode('{"message":{"content":"reply"}}\n'),
    ])

    expect(events).toEqual([
      { message: { content: 'Half ' }, done: false },
      { message: { content: 'reply' } },
    ])
    expect(events.map(e => e.message?.content ?? '').join('')).toBe('Half reply')
    expect(events.some(e => e.done === true)).toBe(false)
  })
})

describe('extractStreamPerf', () => {
  it('computes perf stats for a completed event with timing fields', () => {
    expect(extractStreamPerf({
      done: true,
      eval_count: 10,
      eval_duration: 2_000_000_000,
      prompt_eval_count: 42,
      total_duration: 2_456_700_000,
    })).toEqual({
      tps: 5,
      evalCount: 10,
      promptTokens: 42,
      totalMs: 2457,
    })
  })

  it('defaults missing prompt_eval_count and total_duration to 0', () => {
    expect(extractStreamPerf({
      done: true,
      eval_count: 4,
      eval_duration: 1_000_000_000,
    })).toEqual({
      tps: 4,
      evalCount: 4,
      promptTokens: 0,
      totalMs: 0,
    })
  })

  it('returns undefined when not done or timing fields are missing/zero', () => {
    expect(extractStreamPerf({ done: false, eval_count: 4, eval_duration: 1e9 })).toBeUndefined()
    expect(extractStreamPerf({ done: true, eval_count: 0, eval_duration: 1e9 })).toBeUndefined()
    expect(extractStreamPerf({ done: true, eval_count: 4, eval_duration: 0 })).toBeUndefined()
    expect(extractStreamPerf({ done: true })).toBeUndefined()
  })
})
