import { NextRequest, NextResponse } from 'next/server'
import { OLLAMA_URL } from '@/lib/ollama'
import { getCachedModels, setCachedModels } from '@/lib/models-cache'

const OLLAMA = OLLAMA_URL

export async function GET(req: NextRequest) {
  let refresh = false
  try {
    refresh = new URL(req.url).searchParams.get('refresh') === '1'
  } catch { /* treat as a normal request */ }

  if (!refresh) {
    const cached = getCachedModels()
    if (cached) {
      return NextResponse.json(cached, { headers: { 'X-Cache': 'hit' } })
    }
  }

  try {
    const res = await fetch(`${OLLAMA}/api/tags`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) throw new Error(`Ollama returned ${res.status}`)
    const data = await res.json()
    setCachedModels(data)
    return NextResponse.json(data, { headers: { 'X-Cache': 'miss' } })
  } catch {
    return NextResponse.json(
      { error: 'Ollama is not reachable. Open Ollama from the Windows Start menu, then click Retry.' },
      { status: 503 }
    )
  }
}
