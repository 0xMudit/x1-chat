import { NextResponse } from 'next/server'
import { readPreferences, savePreferences } from '@/lib/db'

export const dynamic = 'force-dynamic'

export function GET() {
  return NextResponse.json(readPreferences(), { headers: { 'Cache-Control': 'no-store' } })
}

export async function PUT(req: Request) {
  const data = await req.json().catch(() => null)
  const s = data?.settings
  if (!s || !['light','dark'].includes(data.theme) ||
    typeof s.system !== 'string' || s.system.length > 100000 ||
    !Number.isInteger(s.ctx) || s.ctx < 512 || s.ctx > 8192 ||
    !Number.isInteger(s.predict) || s.predict < -1 || s.predict > 8192 ||
    !Number.isFinite(s.temp) || s.temp < 0 || s.temp > 2 ||
    (s.sidebarCollapsed !== undefined && typeof s.sidebarCollapsed !== 'boolean') ||
    typeof s.showPerf !== 'boolean' || typeof s.autoTitle !== 'boolean') {
    return NextResponse.json({ error: 'Invalid preferences' }, { status: 400 })
  }
  const { system, ctx, predict, temp, showPerf, autoTitle } = s
  savePreferences({ theme: data.theme, settings: { system, ctx, predict, temp, showPerf, autoTitle, sidebarCollapsed: s.sidebarCollapsed ?? false } })
  return NextResponse.json({ saved: true })
}
