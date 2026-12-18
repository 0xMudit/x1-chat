import { NextResponse } from 'next/server'
import { listMessages, addMessage, updateMessage } from '@/lib/db'

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const messages = await listMessages(params.id)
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
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json()
    const { role, content, images, stopped, perf } = body

    // Empty content is allowed: the assistant placeholder starts empty.
    if (
      typeof role !== 'string' ||
      !['user', 'assistant', 'system'].includes(role) ||
      typeof content !== 'string' ||
      content.length > 100000
    ) {
      return NextResponse.json(
        { error: 'Invalid role or content' },
        { status: 400 }
      )
    }

    const message = await addMessage({
      chatId: params.id,
      role: role as 'user' | 'assistant' | 'system',
      content,
      images,
      stopped,
      perf,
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
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json()
    const { messageId, ...patch } = body

    if (!messageId) {
      return NextResponse.json(
        { error: 'Message ID is required' },
        { status: 400 }
      )
    }

    const updated = await updateMessage(messageId, patch, params.id)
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