import { NextRequest, NextResponse } from 'next/server'
import { OLLAMA_URL } from '@/lib/ollama'

const OLLAMA = OLLAMA_URL

export async function GET(req: NextRequest) {
  const name = req.nextUrl.searchParams.get('name')?.trim()
  if (!name) return NextResponse.json({ error: 'name parameter required' }, { status: 400 })

  try {
    const res = await fetch(`${OLLAMA}/api/show`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
      signal: AbortSignal.timeout(10000),
    })
    if (!res.ok) {
      const j = await res.json().catch(() => ({}))
      return NextResponse.json({ error: j.error ?? `Ollama returned ${res.status}` }, { status: res.status })
    }
    return NextResponse.json(await res.json())
  } catch {
    return NextResponse.json({ error: 'Ollama not reachable' }, { status: 503 })
  }
}
