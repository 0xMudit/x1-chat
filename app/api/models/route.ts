import { NextRequest, NextResponse } from 'next/server'
import { activeModel, checkEngine } from '@/lib/engine'
import { getCachedModels, setCachedModels } from '@/lib/models-cache'



export async function GET(req: NextRequest) {
  let refresh = false
  try {
    refresh = new URL(req.url).searchParams.get('refresh') === '1'
  } catch { /* treat as a normal request */ }

  if (!refresh && !process.env.X1_ACTIVE_MODEL) {
    const cached = getCachedModels()
    if (cached) {
      return NextResponse.json(cached, { headers: { 'X-Cache': 'hit' } })
    }
  }

  try {
    const res = await checkEngine()
    if (!res.ok) throw new Error('Model unavailable')
    const MODEL = activeModel()
    const data = { models: [{ name: MODEL, model: MODEL }] }
    setCachedModels(data)
    return NextResponse.json(data, { headers: { 'X-Cache': 'miss' } })
  } catch {
    return NextResponse.json(
      { error: 'The built-in model is unavailable. Restart X1 Chat.' },
      { status: 503 }
    )
  }
}
