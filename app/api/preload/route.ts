import { NextRequest, NextResponse } from 'next/server'
import { OLLAMA_URL } from '@/lib/ollama'
import { maxPerformanceOptions } from '@/lib/performance'

const OLLAMA = OLLAMA_URL

// Loads a model into RAM/VRAM at startup and keeps it there, so the first
// reply does not wait for a cold model load.
export async function POST(req: NextRequest) {
  let payload: unknown
  try { payload = await req.json() }
  catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) }

  const model = typeof payload === 'object' && payload !== null
    ? (payload as Record<string, unknown>).model
    : undefined
  if (typeof model !== 'string' || !model.trim() || model.length > 200) {
    return NextResponse.json({ error: 'Invalid model name' }, { status: 400 })
  }

  try {
    const res = await fetch(`${OLLAMA}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        keep_alive: -1,
        options: maxPerformanceOptions(),
      }),
      signal: AbortSignal.timeout(120_000),
    })
    if (!res.ok) {
      const j = await res.json().catch(() => ({}))
      return NextResponse.json(
        { error: (j as Record<string, string>).error ?? `Ollama returned ${res.status}` },
        { status: res.status }
      )
    }
    return NextResponse.json({ loaded: true, model })
  } catch {
    return NextResponse.json(
      { error: 'Unable to reach Ollama. Make sure it is running.' },
      { status: 503 }
    )
  }
}
