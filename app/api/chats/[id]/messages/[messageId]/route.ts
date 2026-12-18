import { NextResponse } from 'next/server'
import { updateMessage } from '@/lib/neon-db'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function PUT(
  request: Request,
  { params }: { params: { id: string; messageId: string } }
) {
  try {
    if (!UUID.test(params.id) || !UUID.test(params.messageId)) {
      return NextResponse.json({ error: 'Invalid id' }, { status: 400 })
    }

    let body: Record<string, unknown>
    try {
      body = await request.json()
    } catch {
      return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
    }

    const patch: {
      content?: string
      stopped?: boolean
      perf?: { tps: number; evalCount: number; promptTokens: number; totalMs: number }
    } = {}

    if (body.content !== undefined) {
      if (typeof body.content !== 'string' || body.content.length > 100000) {
        return NextResponse.json({ error: 'Invalid content' }, { status: 400 })
      }
      patch.content = body.content
    }
    if (body.stopped !== undefined) {
      if (typeof body.stopped !== 'boolean') {
        return NextResponse.json({ error: 'Invalid stopped flag' }, { status: 400 })
      }
      patch.stopped = body.stopped
    }
    if (body.perf !== undefined) {
      if (typeof body.perf !== 'object' || body.perf === null) {
        return NextResponse.json({ error: 'Invalid perf data' }, { status: 400 })
      }
      patch.perf = body.perf as { tps: number; evalCount: number; promptTokens: number; totalMs: number }
    }
    if (Object.keys(patch).length === 0) {
      return NextResponse.json({ error: 'Nothing to update' }, { status: 400 })
    }

    const updated = await updateMessage(params.messageId, patch, params.id)
    if (!updated) {
      return NextResponse.json({ error: 'Message not found' }, { status: 404 })
    }
    return NextResponse.json({ updated: true })
  } catch (error) {
    console.error('Error updating message:', error)
    return NextResponse.json(
      { error: 'Failed to update message' },
      { status: 500 }
    )
  }
}
