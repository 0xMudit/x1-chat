import { NextResponse } from 'next/server'
import { OLLAMA_URL } from '@/lib/ollama'

export async function GET() {
  const health: Record<string, unknown> = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: '2.0.0',
    environment: process.env.NODE_ENV || 'development',
  }

  // Check Ollama connection
  let ollamaStatus = 'unreachable' as string
  try {
    const res = await fetch(`${OLLAMA_URL}/api/tags`)
    ollamaStatus = res.ok ? 'connected' : 'unreachable'
    ;(health as any).ollama = ollamaStatus
    ;(health as any).ollamaStatus = res.status
  } catch {
    ;(health as any).ollama = 'unreachable'
    ;(health as any).ollamaError = 'Timeout or connection refused'
  }

  ;(health as any).ollama = ollamaStatus

  // Check for critical errors
  const errors: string[] = []
  if (ollamaStatus === 'unreachable') {
    errors.push('Ollama is not running. Start Ollama from the Windows Start menu.')
  }

  ;(health as any).errors = errors
  ;(health as any).errorCount = errors.length

  const statusCode = errors.length > 0 ? 503 : 200
  return NextResponse.json(health, { status: statusCode })
}