import { NextResponse } from 'next/server'
import { OLLAMA_URL } from '@/lib/ollama'
import pkg from '@/package.json'

export const dynamic = 'force-dynamic'

export async function GET() {
  let ollamaStatus: number | undefined
  try {
    const response = await fetch(`${OLLAMA_URL}/api/tags`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    })
    ollamaStatus = response.status
  } catch {
    // A stopped or unresponsive Ollama is reported below.
  }

  const connected = ollamaStatus !== undefined && ollamaStatus >= 200 && ollamaStatus < 300
  const errors = connected ? [] : ['Cannot reach Ollama. Check that Ollama is running.']
  return NextResponse.json({
    status: connected ? 'healthy' : 'unavailable',
    version: pkg.version,
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
    ollama: connected ? 'connected' : 'unreachable',
    ollamaStatus,
    errors,
    errorCount: errors.length,
  }, { status: connected ? 200 : 503, headers: { 'Cache-Control': 'no-store' } })
}
