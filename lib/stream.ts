// Pure streaming parser for NDJSON responses from /api/chat.
import type { Message } from '@/types'

export interface StreamEvent {
  message?: {
    content?: string
    [key: string]: unknown
  }
  done?: boolean
  error?: unknown
  cached?: boolean
  eval_count?: number
  eval_duration?: number
  prompt_eval_count?: number
  prompt_eval_duration?: number
  total_duration?: number
  load_duration?: number
  [key: string]: unknown
}

function parseLine(raw: string): StreamEvent | null {
  const line = raw.trim()
  if (!line) return null

  let parsed: unknown
  try {
    parsed = JSON.parse(line)
  } catch {
    return null
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return null
  }

  return parsed as StreamEvent
}

export class NdjsonStreamParser {
  private buffer = ''

  push(chunk: string): StreamEvent[] {
    this.buffer += chunk
    const events: StreamEvent[] = []
    let pos: number
    while ((pos = this.buffer.indexOf('\n')) >= 0) {
      const event = parseLine(this.buffer.slice(0, pos))
      this.buffer = this.buffer.slice(pos + 1)
      if (event) events.push(event)
    }
    return events
  }

  flush(): StreamEvent[] {
    const remaining = this.buffer
    this.buffer = ''
    const event = parseLine(remaining)
    return event ? [event] : []
  }
}

export function extractStreamPerf(event: StreamEvent): Message['perf'] | undefined {
  if (!event.done) return undefined
  if (typeof event.eval_count !== 'number' || typeof event.eval_duration !== 'number') {
    return undefined
  }
  if (!event.eval_count || !event.eval_duration) return undefined

  return {
    tps: event.eval_count / (event.eval_duration / 1e9),
    evalCount: event.eval_count,
    promptTokens: typeof event.prompt_eval_count === 'number' ? event.prompt_eval_count : 0,
    totalMs: Math.round((typeof event.total_duration === 'number' ? event.total_duration : 0) / 1e6),
  }
}
