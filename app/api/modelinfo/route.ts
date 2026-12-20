import { NextRequest, NextResponse } from 'next/server'
import { MODEL, activeModel } from '@/lib/engine'

export async function GET(req: NextRequest) {
  const name = req.nextUrl.searchParams.get('name')?.trim()
  if (name !== activeModel()) return NextResponse.json({ error: 'Unknown local model' }, { status: 400 })
  if (name && name !== MODEL) return NextResponse.json({
    details: { family: name.split('-')[0], parameter_size: name.split('-')[1], quantization_level: 'Q4_K_M · Text only', format: 'GGUF' },
  })
  return NextResponse.json({
    details: { family: 'Qwen3.5 · Heretic Uncensored', parameter_size: '0.8B',
      quantization_level: 'Q4_K_M · Q8_0 vision', format: 'GGUF' },
  })
}
