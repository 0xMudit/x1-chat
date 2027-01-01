import { NextResponse } from 'next/server'
import { updateMessage } from '@/lib/db'
import { isUuid, isValidPerf, MAX_CONTENT_LEN } from '@/lib/validate'

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string; messageId: string }> }
) {
  try {
    if (!isUuid((await params).id) || !isUuid((await params).messageId)) {
      return NextResponse.json({ error: 'Invalid id' }, { status: 400 })
    }

    let body: Record<string, unknown>
    try {
      body = await request.json()
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return NextResponse.json({ error: 'Expected a JSON object' }, { status: 400 })
      }
    } catch {
      return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
    }

    const patch: {
      content?: string
      stopped?: boolean
      perf?: { tps: number; evalCount: number; promptTokens: number; totalMs: number }
    } = {}

    if (body.content !== undefined) {
      if (typeof body.content !== 'string' || body.content.length > MAX_CONTENT_LEN) {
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
      if (!isValidPerf(body.perf)) {
        return NextResponse.json({ error: 'Invalid perf data' }, { status: 400 })
      }
      patch.perf = body.perf
    }
    if (Object.keys(patch).length === 0) {
      return NextResponse.json({ error: 'Nothing to update' }, { status: 400 })
    }

    const updated = await updateMessage((await params).messageId, patch, (await params).id)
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
