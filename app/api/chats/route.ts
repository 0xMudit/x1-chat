import { NextResponse } from 'next/server'
import { listChats, createChat } from '@/lib/db'
import { MAX_TITLE_LEN } from '@/lib/validate'

export async function GET() {
  try {
    const chats = await listChats()
    return NextResponse.json(chats)
  } catch (error) {
    console.error('Error fetching chats:', error)
    return NextResponse.json(
      { error: 'Failed to fetch chats' },
      { status: 500 }
    )
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { title, pinned } = body

    if (typeof title !== 'string' || title.trim().length === 0 || title.length > MAX_TITLE_LEN) {
      return NextResponse.json(
        { error: `Title is required (max ${MAX_TITLE_LEN} chars)` },
        { status: 400 }
      )
    }
    if (pinned !== undefined && typeof pinned !== 'boolean') {
      return NextResponse.json({ error: 'pinned must be a boolean' }, { status: 400 })
    }

    const chat = await createChat(title, pinned ?? false)
    return NextResponse.json(chat, { status: 201 })
  } catch (error) {
    console.error('Error creating chat:', error)
    return NextResponse.json(
      { error: 'Failed to create chat' },
      { status: 500 }
    )
  }
}