import { NextResponse } from 'next/server'
import { listMessages, addMessage, updateMessage } from '@/lib/db'
import { isUuid, isValidImageList, isValidPerf, MAX_CONTENT_LEN } from '@/lib/validate'

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!isUuid((await params).id)) {
      return NextResponse.json({ error: 'Invalid chat id' }, { status: 400 })
    }
    const messages = await listMessages((await params).id)
    return NextResponse.json(messages)
  } catch (error) {
    console.error('Error fetching messages:', error)
    return NextResponse.json(
      { error: 'Failed to fetch messages' },
      { status: 500 }
    )
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!isUuid((await params).id)) {
      return NextResponse.json({ error: 'Invalid chat id' }, { status: 400 })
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

    const { role, content, images, stopped, perf } = body

    // Empty content is allowed: the assistant placeholder starts empty.
    if (
      typeof role !== 'string' ||
      !['user', 'assistant', 'system'].includes(role) ||
      typeof content !== 'string' ||
      content.length > MAX_CONTENT_LEN
    ) {
      return NextResponse.json(
        { error: 'Invalid role or content' },
        { status: 400 }
      )
    }
    if (images !== undefined && !isValidImageList(images)) {
      return NextResponse.json({ error: 'Invalid images' }, { status: 400 })
    }
    if (stopped !== undefined && typeof stopped !== 'boolean') {
      return NextResponse.json({ error: 'Invalid stopped flag' }, { status: 400 })
    }
    if (perf !== undefined && !isValidPerf(perf)) {
      return NextResponse.json({ error: 'Invalid perf data' }, { status: 400 })
    }

    const message = await addMessage({
      chatId: (await params).id,
      role: role as 'user' | 'assistant' | 'system',
      content,
      images: images as string[] | undefined,
      stopped: stopped as boolean | undefined,
      perf: perf as { tps: number; evalCount: number; promptTokens: number; totalMs: number } | undefined,
    })

    return NextResponse.json(message, { status: 201 })
  } catch (error) {
    if (error instanceof Error && error.message === 'Chat not found') {
      return NextResponse.json({ error: 'Chat not found' }, { status: 404 })
    }
    console.error('Error adding message:', error)
    return NextResponse.json(
      { error: 'Failed to add message' },
      { status: 500 }
    )
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!isUuid((await params).id)) {
      return NextResponse.json({ error: 'Invalid chat id' }, { status: 400 })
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

    const { messageId, content, stopped, perf } = body

    if (!isUuid(messageId)) {
      return NextResponse.json({ error: 'Valid message ID is required' }, { status: 400 })
    }

    const patch: {
      content?: string
      stopped?: boolean
      perf?: { tps: number; evalCount: number; promptTokens: number; totalMs: number }
    } = {}
    if (content !== undefined) {
      if (typeof content !== 'string' || content.length > MAX_CONTENT_LEN) {
        return NextResponse.json({ error: 'Invalid content' }, { status: 400 })
      }
      patch.content = content
    }
    if (stopped !== undefined) {
      if (typeof stopped !== 'boolean') {
        return NextResponse.json({ error: 'Invalid stopped flag' }, { status: 400 })
      }
      patch.stopped = stopped
    }
    if (perf !== undefined) {
      if (!isValidPerf(perf)) {
        return NextResponse.json({ error: 'Invalid perf data' }, { status: 400 })
      }
      patch.perf = perf
    }
    if (Object.keys(patch).length === 0) {
      return NextResponse.json({ error: 'Nothing to update' }, { status: 400 })
    }

    const updated = await updateMessage(messageId, patch, (await params).id)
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
