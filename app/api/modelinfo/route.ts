import { NextRequest, NextResponse } from 'next/server'
import { MODEL } from '@/lib/engine'

export async function GET(req: NextRequest) {
  const name = req.nextUrl.searchParams.get('name')?.trim()
  if (name !== MODEL) return NextResponse.json({ error: 'Unknown local model' }, { status: 400 })
  return NextResponse.json({
    details: { family: 'Qwen3.5 · Heretic Uncensored', parameter_size: '0.8B',
      quantization_level: 'Q4_K_M · Q8_0 vision', format: 'GGUF' },
  })
}
