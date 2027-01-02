import { it, expect } from 'vitest'
import { PUT as rename } from './chats/[id]/route'
import { PUT as edit, POST as send } from './chats/[id]/messages/route'
import { PUT as patch } from './chats/[id]/messages/[messageId]/route'
import { POST as chat } from './chat/route'
import { isValidImageList, isValidPerf } from '@/lib/validate'

const params = Promise.resolve({ id: crypto.randomUUID(), messageId: crypto.randomUUID() })
const req = (value: unknown) => new Request('http://localhost/api/chat', {method:'POST',body:JSON.stringify(value)})

it.each([null, true, [], 1])('rejects invalid chat writes without touching storage (%j)', async value => {
  for(const handler of [rename, edit, send, patch]){
    expect((await handler(req(value),{params})).status).toBe(400)
  }
})
it('validates both stored and streamed attachments and model options', async()=>{
  for(const body of [
    {role:'speaker'}, {images:['data:image/png;base64,']}, {images:['not an image']},
    {images:Array(5).fill('data:image/png;base64,AAAA')},
  ]) {
    const message = {role:'user',content:'3+4',...body}
    expect((await chat(req({model:'local',messages:[message]}) as Parameters<typeof chat>[0])).status).toBe(400)
    expect((await send(req(message), {params})).status).toBe(400)
  }
  for(const options of [true, [], 'x',{temperature:-1},{temperature:3},{num_predict:-2},{num_ctx:0}]){
    expect((await chat(req({model:'local',messages:[{role:'user',content:'3+4'}],options}) as Parameters<typeof chat>[0])).status).toBe(400)
  }
})
it('rejects invalid base64 lengths, characters, padding and negative measurements',()=>{
  for(const data of ['','d','==','AAA==','a!!b','AA=A',' AAA']){
    expect(isValidImageList(['data:image/png;base64,'+data])).toBe(false)
  }
  expect(isValidImageList(['data:image/jpeg;base64,YQ==','data:image/gif;base64,YQ'])).toBe(true)
  expect(isValidPerf({tps:0,totalMs:0,evalCount:0,promptTokens:-1})).toBe(false)
})
