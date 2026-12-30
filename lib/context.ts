import type { Message } from '@/types'
import { estimateTokens } from '@/lib/utils'

export interface ContextWindowOptions {
  ctx: number          // model context size in tokens (num_ctx)
  reserve: number      // tokens to keep free for the model's reply
  system?: string      // system prompt, cached/stabilized as the first message
  imageTokens?: number // rough token cost per attached image
}

// Rough token cost of one message. Text is estimated at ~4 chars per token.
export function messageTokens(m: Message, imageTokens = 256): number {
  let tokens = estimateTokens(m.content)
  if (m.images?.length) tokens += m.images.length * imageTokens
  return tokens
}

// Keep only the newest messages that fit in the context window.
// The system prompt is always first and unchanged, so the prefix stays
// identical between turns and local model can reuse its KV prefix cache.
export function buildContextWindow(messages: Message[], opts: ContextWindowOptions): Message[] {
  const { ctx, reserve, system, imageTokens = 256 } = opts
  const budget = Math.max(0, ctx - reserve)
  const trimmedSystem = system?.trim() ?? ''
  const systemMsg: Message | null = trimmedSystem ? { role: 'system', content: trimmedSystem } : null

  let used = systemMsg ? messageTokens(systemMsg, imageTokens) : 0
  const kept: Message[] = []

  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i]
    if (m.role !== 'user' && m.role !== 'assistant') continue
    if (!m.content && !(m.role === 'user' && m.images?.some(src => src.trim()))) continue
    const cost = messageTokens(m, imageTokens)
    // Always keep the newest message, even if it alone is bigger than the budget.
    if (kept.length > 0 && used + cost > budget) break
    kept.unshift(m)
    used += cost
  }

  return systemMsg ? [systemMsg, ...kept] : kept
}

// Tokens to reserve for the reply when num_predict is -1 (unlimited).
export function replyReserve(ctx: number, predict: number): number {
  if (predict > 0) return predict
  return Math.min(1024, Math.max(256, Math.floor(ctx * 0.25)))
}
