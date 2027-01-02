import { it, expect, vi, afterEach } from 'vitest'
import { POST } from './route'
import { clearResponseCache } from '@/lib/response-cache'

const data = 'data: {"choices":[{"delta":{"content":"完了 😊"}}]}\r\n'
const stats = 'data: {"usage":{"completion_tokens":2,"prompt_tokens":7}}'
async function run(){
 const request = new Request('http://localhost/api/chat', {method:'POST',body:JSON.stringify({model:'local',messages:[{role:'user',content:'hi'}]})})
 const response = await POST(request as Parameters<typeof POST>[0])
 return (await response.text()).trim().split('\n').map(s=>JSON.parse(s))
}
afterEach(()=>{vi.unstubAllGlobals();clearResponseCache()})
it.each(['data: [DONE]',stats,stats+'\n'+stats+'\ndata: [DONE]\n\n'])('completes once, including at EOF and across split UTF-8 bytes (%s)',async ending=>{
 const mock = vi.fn(async()=>new Response(new ReadableStream({
  start(controller){
   for(const byte of new TextEncoder().encode(data+ending)) controller.enqueue(Uint8Array.of(byte))
   controller.close()
  }
 })))
 vi.stubGlobal('fetch',mock)
 for(let i=0;i<2;i++){
  const lines=await run()
  expect(lines.filter(row=>row.done)).toHaveLength(1)
  expect(lines.map(row=>row.message.content).join('')).toBe('完了 😊')
 }
 expect(mock).toHaveBeenCalledTimes(1)
})
it.each(['','data: [DONE]',data,data+'data: {"error":"bad"}',data+'data: broken\n'+stats])('reports invalid or interrupted output and never caches partial answers (%s)',async body=>{
 const mock=vi.fn(async()=>new Response(body))
 vi.stubGlobal('fetch',mock)
 for(let i=0;i<2;i++)expect((await run()).at(-1).error).toMatch(/incomplete/)
 expect(mock).toHaveBeenCalledTimes(2)
})
