import {it,expect} from 'vitest'
import {ReplyQueue} from './replies'

it('runs local replies in order and removes cancelled chats from the wait list',async()=>{
  const queue=new ReplyQueue()
  const start=()=>queue.acquire(new AbortController().signal)
  const finish=await start()
  const stop=new AbortController()
  const waiting=queue.acquire(stop.signal)
  let started=false
  const next=start().then(release=>{started=true;return release})
  stop.abort()
  await expect(waiting).rejects.toMatchObject({name:'AbortError'})
  expect(started).toBe(false)
  finish()
  const release=await next
  expect(started).toBe(true)
  release()
  await expect(queue.acquire(stop.signal)).rejects.toMatchObject({name:'AbortError'})
  const last=await start()
  last()
})
