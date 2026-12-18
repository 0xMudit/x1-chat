import { NextResponse } from 'next/server'
import { OLLAMA_URL } from '@/lib/ollama'

const OLLAMA = OLLAMA_URL

export async function GET() {
  try {
    const res = await fetch(`${OLLAMA}/api/tags`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) throw new Error(`Ollama returned ${res.status}`)
    const data = await res.json()
    return NextResponse.json(data)
  } catch {
    return NextResponse.json(
      { error: 'Ollama is not reachable. Open Ollama from the Windows Start menu, then click Retry.' },
      { status: 503 }
    )
  }
}
