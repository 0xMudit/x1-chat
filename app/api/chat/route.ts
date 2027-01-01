import { NextRequest, NextResponse } from 'next/server'
import { isValidImageList } from '@/lib/validate'
import { calculate } from '@/lib/calculation'
import type { Message } from '@/types'
import { buildContextWindow, replyReserve } from '@/lib/context'
import { getCanonicalSystemPrompt } from '@/lib/prompt-cache'
import { cacheKey, getCachedResponse, setCachedResponse, type CachedPerf, type CachedResponse } from '@/lib/response-cache'
import { ENGINE, activeModel, engineHeaders, imagePart } from '@/lib/engine'
const MAX_BODY = 32 * 1024 * 1024

function streamHeaders(promptCacheHit: boolean, windowedCount: number, responseCache: string) {
  return {
    'Content-Type': 'application/x-ndjson; charset=utf-8',
    'Cache-Control': 'no-cache, no-store, no-transform',
    'X-Accel-Buffering': 'no',
    'X-Content-Type-Options': 'nosniff',
    'X-Prompt-Cache': promptCacheHit ? 'hit' : 'miss',
    'X-Context-Messages': String(windowedCount),
    'X-Response-Cache': responseCache,
  }
}

function replayCachedResponse(
  cached: CachedResponse,
  promptCacheHit: boolean,
  windowedCount: number
): NextResponse {
  const encoder = new TextEncoder()
  const readable = new ReadableStream({
    async start(controller) {
      try {
        // Replay in small chunks so the client still renders a live stream.
        const content = cached.content
        const chunkSize = Math.max(24, Math.ceil(content.length / 40))
        for (let i = 0; i < content.length; i += chunkSize) {
          const chunk = content.slice(i, i + chunkSize)
          controller.enqueue(
            encoder.encode(JSON.stringify({ message: { content: chunk }, done: false, cached: true }) + '\n')
          )
          await new Promise(r => setTimeout(r, 8))
        }
        const result: Record<string, unknown> = { message: { content: '' }, done: true, cached: true }
        if (cached.perf) {
          result.eval_count = cached.perf.evalCount
          result.prompt_eval_count = cached.perf.promptTokens
          result.eval_duration = cached.perf.tps > 0 ? (cached.perf.evalCount / cached.perf.tps) * 1e9 : 0
          result.total_duration = cached.perf.totalMs * 1e6
        }
        controller.enqueue(encoder.encode(JSON.stringify(result) + '\n'))
      } catch { /* stream cancelled */ }
      finally { controller.close() }
    },
  })

  return new NextResponse(readable, {
    status: 200,
    headers: streamHeaders(promptCacheHit, windowedCount, 'hit'),
  })
}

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
    if (msg.images !== undefined && (!Array.isArray(msg.images) || msg.images.some(i => typeof i !== 'string'))) {
      return NextResponse.json({ error: 'Invalid image list' }, { status: 400 })
    }
    if (typeof msg.role !== 'string' || !['user','assistant','system'].includes(msg.role) || typeof msg.content !== 'string') {
      return NextResponse.json({ error: 'Invalid message fields' }, { status: 400 })
    }
    if (msg.content.length > 100000) {
      return NextResponse.json({ error: 'Message too long' }, { status: 400 })
    }
    const hasImage = Array.isArray(msg.images) && msg.images.some(i => typeof i === 'string' && i.trim().length > 0)
    if (msg.role === 'user' && !msg.content.trim() && !hasImage) {
      return NextResponse.json({ error: 'Invalid message fields' }, { status: 400 })
    }
    if (msg.images !== undefined && !isValidImageList(msg.images)) {
      return NextResponse.json({ error: 'Invalid image list' }, { status: 400 })
    }
  }

  // Keep the system prompt stable/first (prompt cache) and fit history to the
  // context window so the server never sends an oversized prompt upstream.
  const reqOptions = ((payload as Record<string, unknown>).options ?? {}) as Record<string, unknown>
  const { num_ctx: ctx, num_predict: predict, temperature } = reqOptions
  if (typeof reqOptions !== 'object' || Array.isArray(reqOptions) ||
      (ctx !== undefined && (typeof ctx !== 'number' || !Number.isInteger(ctx) || ctx < 1)) ||
      (predict !== undefined && (typeof predict !== 'number' || !Number.isInteger(predict) || predict < -1)) ||
      (temperature !== undefined && (typeof temperature !== 'number' || !Number.isFinite(temperature) || temperature < 0 || temperature > 2))) {
    return NextResponse.json({ error: 'Invalid model options' }, { status: 400 })
  }
  const numCtx = typeof reqOptions.num_ctx === 'number' && reqOptions.num_ctx > 0 ? Math.min(reqOptions.num_ctx, 8192) : 4096
  const numPredict = typeof reqOptions.num_predict === 'number' ? reqOptions.num_predict : -1
  const reserve = replyReserve(numCtx, numPredict)

  const typedMessages = messages as Message[]
  const rawSystem = typedMessages
    .filter(m => m.role === 'system' && m.content)
    .map(m => m.content)
    .join('\n\n')
  const servingModel = activeModel()
  const { text: system, hit: promptCacheHit } = getCanonicalSystemPrompt(servingModel, rawSystem)
  const windowed = buildContextWindow(typedMessages, { ctx: numCtx, reserve, system })

  const last = typedMessages[typedMessages.length - 1]
  const answer = last.role === 'user' && !last.images?.length ? calculate(last.content) : undefined
  if (answer) {
    const body = [{ message: { content: answer }, done: false }, { message: { content: '' }, done: true }]
    return new NextResponse(body.map(row => JSON.stringify(row) + '\n').join(''), {
      headers: streamHeaders(promptCacheHit, windowed.length, 'bypass'),
    })
  }

  const options = {
    max_tokens: numPredict > 0 ? Math.min(numPredict, numCtx) : -1,
    temperature: typeof reqOptions.temperature === 'number' ? reqOptions.temperature : 0.7,
  }

  // Response cache is on by default. Clients can opt out with `cache: false`
  // (for example, the Regenerate action must run the model again).
  const useCache = (payload as Record<string, unknown>).cache !== false
  const key = useCache ? cacheKey(servingModel, windowed, options) : ''
  if (useCache) {
    const cached = getCachedResponse(key)
    if (cached) return replayCachedResponse(cached, promptCacheHit, windowed.length)
  }

  const body = {
    model: servingModel,
    messages: windowed.map(({ role, content, images }) => ({
      role,
      content: images?.length ? [{ type: 'text', text: content }, ...images.map(imagePart)] : content,
    })),
    ...options,
    stream: true,
    stream_options: { include_usage: true },
  }

  const abortCtrl = new AbortController()
  const timer = setTimeout(() => abortCtrl.abort(), 300_000)
  const onReqAbort = () => abortCtrl.abort()
  if (req.signal) req.signal.addEventListener('abort', onReqAbort, { once: true })
  const cleanup = () => {
    clearTimeout(timer)
    if (req.signal) req.signal.removeEventListener('abort', onReqAbort)
  }

  let upstream: Response
  try {
    upstream = await fetch(`${ENGINE}/v1/chat/completions`, {
      method: 'POST',
      headers: engineHeaders(),
      body: JSON.stringify(body),
      signal: abortCtrl.signal,
    })
  } catch {
    cleanup()
    return NextResponse.json({ error: 'The built-in model is unavailable. Restart X1 Chat.' }, { status: 503 })
  }

  if (!upstream.ok) {
    cleanup()
    const j = await upstream.json().catch(() => ({}))
    return NextResponse.json(
      { error: j.error?.message ?? `Local model returned ${upstream.status}` },
      { status: upstream.status }
    )
  }

  // Stream the response back and collect the full reply for the response cache.
  const encoder = new TextEncoder()
  let reader: ReadableStreamDefaultReader<Uint8Array> | null = null
  const readable = new ReadableStream({
    async start(controller) {
      reader = upstream.body!.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      let fullContent = ''
      let sawDone = false
      let errored = false
      let perf: CachedPerf | undefined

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
              if (!line.startsWith('data:')) continue
              const data = line.slice(5).trim()
              if (data === '[DONE]') continue
              const chunk = JSON.parse(data)
              const timing = chunk.timings
              const item = {
                message: { content: chunk.choices?.[0]?.delta?.content || '' },
                done: !!chunk.usage,
                error: chunk.error?.message,
                eval_count: chunk.usage?.completion_tokens,
                prompt_eval_count: chunk.usage?.prompt_tokens,
                eval_duration: (timing?.predicted_ms || 0) * 1e6,
                total_duration: ((timing?.prompt_ms || 0) + (timing?.predicted_ms || 0)) * 1e6,
              } as Record<string, any>
              const msg = item.message ?? {}
              if (msg.content) fullContent += msg.content
              const result: Record<string, unknown> = {
                message: { content: msg.content ?? '' },
                done: item.done ?? false,
              }
              if (item.done) {
                sawDone = true
                for (const k of ['total_duration','load_duration','prompt_eval_count','eval_count','eval_duration','prompt_eval_duration']) {
                  if (k in item) result[k] = item[k]
                }
                if (item.eval_count && item.eval_duration) {
                  perf = {
                    tps: item.eval_count / (item.eval_duration / 1e9),
                    evalCount: item.eval_count,
                    promptTokens: item.prompt_eval_count || 0,
                    totalMs: Math.round((item.total_duration || 0) / 1e6),
                  }
                }
              }
              if (item.error) {
                errored = true
                result.error = item.error
              }
              controller.enqueue(encoder.encode(JSON.stringify(result) + '\n'))
            } catch { /* skip malformed line */ }
          }
        }
      } catch { /* stream ended or client aborted */ }
      finally {
        cleanup()
        if (useCache && sawDone && !errored && fullContent) {
          setCachedResponse(key, { content: fullContent, perf })
        }
        if (!abortCtrl.signal.aborted || controller.desiredSize !== null) controller.close()
      }
    },
    cancel() {
      abortCtrl.abort()
      reader?.cancel().catch(() => {})
    },
  })

  return new NextResponse(readable, {
    status: 200,
    headers: streamHeaders(promptCacheHit, windowed.length, useCache ? 'miss' : 'bypass'),
  })
}
