import { describe, it, expect } from 'vitest'
import { POST } from '@/app/api/chat/route'

type ChatRequest = Parameters<typeof POST>[0]

function post(body: string): Promise<Response> {
  const req = new Request('http://localhost/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
  })
  return POST(req as unknown as ChatRequest)
}

const okMessage = { role: 'user', content: 'hi' }

describe('POST /api/chat validation', () => {
  it('rejects invalid JSON', async () => {
    expect((await post('{not json')).status).toBe(400)
  })

  it('rejects a missing model or messages', async () => {
    expect((await post(JSON.stringify({ messages: [okMessage] }))).status).toBe(400)
    expect((await post(JSON.stringify({ model: 'llama3.2', messages: [] }))).status).toBe(400)
    expect((await post(JSON.stringify({ model: 'llama3.2' }))).status).toBe(400)
  })

  it('rejects an invalid model name', async () => {
    expect((await post(JSON.stringify({ model: '   ', messages: [okMessage] }))).status).toBe(400)
    expect(
      (await post(JSON.stringify({ model: 'm'.repeat(201), messages: [okMessage] }))).status
    ).toBe(400)
  })

  it('rejects too many messages and non-string fields', async () => {
    const many = Array.from({ length: 1001 }, () => okMessage)
    expect((await post(JSON.stringify({ model: 'llama3.2', messages: many }))).status).toBe(400)
    expect(
      (await post(JSON.stringify({ model: 'llama3.2', messages: [{ role: 'user', content: 42 }] }))).status
    ).toBe(400)
  })

  it('rejects a message that is too long', async () => {
    const long = { role: 'user', content: 'a'.repeat(100001) }
    expect((await post(JSON.stringify({ model: 'llama3.2', messages: [long] }))).status).toBe(400)
  })
})
