import { NextResponse } from 'next/server'

export async function GET() {
  const health: Record<string, unknown> = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: '2.0.0',
    environment: process.env.NODE_ENV || 'development',
  }

  // Check Ollama connection
  try {
    const ollamaRes = await fetch('http://127.0.0.1:11434/api/tags', {
      timeout: 3000,
    })
    health.ollama = ollamaRes.ok ? 'connected' : 'unreachable'
    health.ollamaStatus = ollamaRes.status
  } catch {
    health.ollama = 'unreachable'
    health.ollamaError = 'Timeout or connection refused'
  }

  // Check for critical errors
  const errors: string[] = []
  if ((health.ollama as string) === 'unreachable') {
    errors.push('Ollama is not running. Start Ollama from the Windows Start menu.')
  }

  health.errors = errors
  health.errorCount = errors.length

  const statusCode = errors.length > 0 ? 503 : 200
  return NextResponse.json(health, { status: statusCode })
}