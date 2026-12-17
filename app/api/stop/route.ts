import { NextResponse } from 'next/server'

// Rate limit: max 5 stop requests per minute per IP
const RATE_LIMIT_WINDOW = 60_000 // 1 minute
const RATE_LIMIT_MAX = 5

// In-memory rate limiter (for demo; use Redis in production)
const stopCounts = new Map<string, { count: number; reset: number }>()

export async function POST(req: Request) {
  const ip = req.headers.get('x-forwarded-for') || 'unknown'
  const now = Date.now()

  const entry = stopCounts.get(ip)
  if (entry && now < entry.reset && entry.count >= RATE_LIMIT_MAX) {
    return NextResponse.json(
      { error: 'Rate limit exceeded. Try again in a moment.' },
      { status: 429 }
    )
  }

  // Update rate limit
  if (entry && now >= entry.reset) {
    stopCounts.set(ip, { count: 1, reset: now + RATE_LIMIT_WINDOW })
  } else if (entry) {
    stopCounts.set(ip, { count: entry.count + 1, reset: entry.reset })
  } else {
    stopCounts.set(ip, { count: 1, reset: now + RATE_LIMIT_WINDOW })
  }

  return NextResponse.json({ stopped: true })
}
