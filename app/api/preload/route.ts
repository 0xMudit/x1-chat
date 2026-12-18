import { NextRequest, NextResponse } from 'next/server'
import { checkEngine } from '@/lib/engine'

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
    const res = await checkEngine()
    if (!res.ok) throw new Error('Model unavailable')
    return NextResponse.json({ loaded: true, model })
  } catch {
    return NextResponse.json(
      { error: 'The built-in model is unavailable.' },
      { status: 503 }
    )
  }
}
