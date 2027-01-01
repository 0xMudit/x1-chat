import { NextResponse } from 'next/server'
import { getChat, updateChat, deleteChat } from '@/lib/db'
import { isUuid, MAX_TITLE_LEN } from '@/lib/validate'

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!isUuid((await params).id)) {
      return NextResponse.json({ error: 'Invalid chat id' }, { status: 400 })
    }
    const chat = await getChat((await params).id)
    if (!chat) {
      return NextResponse.json(
        { error: 'Chat not found' },
        { status: 404 }
      )
    }
    return NextResponse.json(chat)
  } catch (error) {
    console.error('Error fetching chat:', error)
    return NextResponse.json(
      { error: 'Failed to fetch chat' },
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

    const { title, pinned } = body
    if (
      title !== undefined &&
      (typeof title !== 'string' || title.trim().length === 0 || title.length > MAX_TITLE_LEN)
    ) {
      return NextResponse.json({ error: `Invalid title (max ${MAX_TITLE_LEN} chars)` }, { status: 400 })
    }
    if (pinned !== undefined && typeof pinned !== 'boolean') {
      return NextResponse.json({ error: 'pinned must be a boolean' }, { status: 400 })
    }

    const chat = await updateChat((await params).id, {
      title: title as string | undefined,
      pinned: pinned as boolean | undefined,
    })
    if (!chat) {
      return NextResponse.json({ error: 'Chat not found' }, { status: 404 })
    }
    return NextResponse.json(chat)
  } catch (error) {
    console.error('Error updating chat:', error)
    return NextResponse.json(
      { error: 'Failed to update chat' },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!isUuid((await params).id)) {
      return NextResponse.json({ error: 'Invalid chat id' }, { status: 400 })
    }
    await deleteChat((await params).id)
    return NextResponse.json({ deleted: true })
  } catch (error) {
    console.error('Error deleting chat:', error)
    return NextResponse.json(
      { error: 'Failed to delete chat' },
      { status: 500 }
    )
  }
}
