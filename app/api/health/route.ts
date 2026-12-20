import { NextResponse } from 'next/server'
import { checkEngine, activeModel } from '@/lib/engine'
import pkg from '@/package.json'

export const dynamic = 'force-dynamic'

export async function GET() {
  let engineStatus: number | undefined
  try {
    const response = await checkEngine()
    engineStatus = response.status
  } catch {
    // A stopped or unresponsive engine is reported below.
  }

  const connected = engineStatus !== undefined && engineStatus >= 200 && engineStatus < 300
  const errors = connected ? [] : ['Restart X1 Chat to reload the model.']
  return NextResponse.json({
    status: connected ? 'healthy' : 'unavailable',
    version: pkg.version,
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
    model: activeModel(),
    engine: connected ? 'connected' : 'unreachable',
    engineStatus,
    errors,
    errorCount: errors.length,
  }, { status: connected ? 200 : 503, headers: { 'Cache-Control': 'no-store' } })
}
