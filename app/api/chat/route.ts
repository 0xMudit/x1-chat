import { NextRequest, NextResponse } from 'next/server'
import type { Message } from '@/types'
import { buildContextWindow, replyReserve } from '@/lib/context'
import { getCanonicalSystemPrompt } from '@/lib/prompt-cache'
import { OLLAMA_URL } from '@/lib/ollama'

const OLLAMA = OLLAMA_URL
const MAX_BODY = 32 * 1024 * 1024

export async function POST(req: NextRequest) {
  const contentLength = Number(req.headers.get('content-length') ?? '0')
  if (contentLength > MAX_BODY)
    return NextResponse.json({ error: 'Request too large' }, { status: 413 })

  let payload: unknown
  try { payload = await req.json() }
  catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) }

  if (
    typeof payload !== 'object' || payload === null ||
    typeof (payload as Record<string, unknown>).model !== 'string' ||
    !Array.isArray((payload as Record<string, unknown>).messages)
  ) {
    return NextResponse.json({ error: 'Invalid chat request' }, { status: 400 })
  }

  const model = (payload as Record<string, unknown>).model as string
  if (!model.trim() || model.length > 200) {
    return NextResponse.json({ error: 'Invalid model name' }, { status: 400 })
  }

  const messages = (payload as Record<string, unknown>).messages as unknown[]
  if (messages.length === 0 || messages.length > 1000) {
    return NextResponse.json({ error: 'Invalid message count' }, { status: 400 })
  }
  for (const m of messages) {
    if (typeof m !== 'object' || m === null) {
      return NextResponse.json({ error: 'Invalid message format' }, { status: 400 })
    }
    const msg = m as Record<string, unknown>
    if (typeof msg.role !== 'string' || typeof msg.content !== 'string') {
      return NextResponse.json({ error: 'Invalid message fields' }, { status: 400 })
    }
    if (msg.content.length > 100000) {
      return NextResponse.json({ error: 'Message too long' }, { status: 400 })
    }
  }

  // Keep the system prompt stable/first (prompt cache) and fit history to the
  // context window so the server never sends an oversized prompt upstream.
  const reqOptions = ((payload as Record<string, unknown>).options ?? {}) as Record<string, unknown>
  const numCtx = typeof reqOptions.num_ctx === 'number' && reqOptions.num_ctx > 0 ? reqOptions.num_ctx : 4096
  const numPredict = typeof reqOptions.num_predict === 'number' ? reqOptions.num_predict : -1
  const reserve = replyReserve(numCtx, numPredict)

  const typedMessages = messages as Message[]
  const rawSystem = typedMessages
    .filter(m => m.role === 'system' && m.content)
    .map(m => m.content)
    .join('\n\n')
  const { text: system, hit: promptCacheHit } = getCanonicalSystemPrompt(model, rawSystem)
  const windowed = buildContextWindow(typedMessages, { ctx: numCtx, reserve, system })

  const body = {
    ...(payload as Record<string, unknown>),
    messages: windowed,
    stream: true,
    think: false,
    keep_alive: '30m',
  }

  let upstream: Response
  try {
    upstream = await fetch(`${OLLAMA}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(300_000),
    })
  } catch {
    return NextResponse.json({ error: 'Unable to reach Ollama. Make sure it is running.' }, { status: 503 })
  }

  if (!upstream.ok) {
    const j = await upstream.json().catch(() => ({}))
    return NextResponse.json(
      { error: (j as Record<string, string>).error ?? `Ollama returned ${upstream.status}` },
      { status: upstream.status }
    )
  }

  // Stream the response back
  const readable = new ReadableStream({
    async start(controller) {
      const reader = upstream.body!.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      try {
        while (true) {
          const { value, done } = await reader.read()
          if (done) break
          buffer += decoder.decode(value, { stream: true })
          let pos: number
          while ((pos = buffer.indexOf('\n')) >= 0) {
            const line = buffer.slice(0, pos).trim()
            buffer = buffer.slice(pos + 1)
            if (!line) continue
            try {
              const item = JSON.parse(line)
              const msg = item.message ?? {}
              const result: Record<string, unknown> = {
                message: { content: msg.content ?? '' },
                done: item.done ?? false,
              }
              if (item.done) {
                for (const k of ['total_duration','load_duration','prompt_eval_count','eval_count','eval_duration','prompt_eval_duration']) {
                  if (k in item) result[k] = item[k]
                }
              }
              if (item.error) result.error = item.error
              controller.enqueue(new TextEncoder().encode(JSON.stringify(result) + '\n'))
            } catch { /* skip malformed line */ }
          }
        }
      } catch { /* stream ended */ }
      finally { controller.close() }
    }
  })

  return new NextResponse(readable, {
    status: 200,
    headers: {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'X-Prompt-Cache': promptCacheHit ? 'hit' : 'miss',
      'X-Context-Messages': String(windowed.length),
    },
  })
}
