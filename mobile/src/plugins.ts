import * as SecureStore from 'expo-secure-store'
import { randomUUID } from 'expo-crypto'
import { phone } from './yuri'
import { validTool, type Tool } from './chats'

export async function connect(tool: Tool, token: string) {
  if (!validTool(tool)) throw Error('Invalid plugin settings.')
  if (!token.trim()) return tool
  if (!/^[\x21-\x7e]{1,1400}$/.test(token.trim())) throw Error('Check the access token.')
  const credential = 'x1.mcp.' + randomUUID()
  await SecureStore.setItemAsync(credential, JSON.stringify([tool.endpoint, token.trim()]))
  return { ...tool, credential }
}
export async function forget(tool: Tool) {
  if (tool.credential?.startsWith('x1.mcp.')) await SecureStore.deleteItemAsync(tool.credential)
}
export async function callTool(tool: Tool, query: string, signal?: AbortSignal) {
  if (!validTool(tool)) throw Error('Invalid plugin settings.')
  let token = ''
  if (tool.credential) {
    const stored = await SecureStore.getItemAsync(tool.credential)
    if (!stored) throw Error('Reconnect this plugin.')
    const [origin, key] = JSON.parse(stored)
    if (origin !== tool.endpoint) throw Error('Reconnect this plugin.')
    token = key
  }
  let args: Record<string, unknown> = { [tool.argument]: query }
  if (tool.json) {
    try {
      args = JSON.parse(query)
    } catch {
      throw Error('Enter a JSON object after the plugin name.')
    }
    if (!args || Array.isArray(args) || typeof args !== 'object')
      throw Error('Enter named tool arguments.')
  }
  let session = ''
  async function send(method: string, params: object, id?: number) {
    if (signal?.aborted) throw Error('Cancelled')
    const response = await phone.rpc(
      tool.endpoint,
      JSON.stringify({ jsonrpc: '2.0', id, method, params }),
      session,
      token,
    )
    if (signal?.aborted) throw Error('Cancelled')
    if (id === 1) session = response.session
    if (!id) return
    const raw = response.body
    const payload = response.type.includes('text/event-stream')
      ? raw
          .split('\n')
          .filter((s) => s.startsWith('data:'))
          .map((s) => JSON.parse(s.slice(5)))
          .find((s) => s.id === id)
      : JSON.parse(raw)
    if (payload?.error || payload?.id !== id || !payload.result)
      throw Error('Plugin could not complete the request.')
    return payload.result
  }
  await send(
    'initialize',
    {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'X1 Chat Mobile', version: '0.5.1' },
    },
    1,
  )
  await send('notifications/initialized', {})
  const result = await send('tools/call', { name: tool.action, arguments: args }, 2)
  const text = result.content
    ?.filter((item: { type: string }) => item.type === 'text')
    .map((item: { text: string }) => item.text)
    .join('\n')
  if (!text || result.isError) throw Error('Plugin returned no usable text.')
  return String(text).slice(0, 16000)
}
