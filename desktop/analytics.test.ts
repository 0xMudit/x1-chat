import {it,expect,vi,afterEach} from 'vitest'
const {createMetrics}=require('./analytics.cjs')
function fixture(){
  let saved:any=null,day='2026-12-30',id=0
  const send=vi.fn(async()=>({status:204}))
  const start=(version='2.0.2-beta.27')=>createMetrics({
    version,platform:'Windows',models:['Qwen3.5-2B'],uuid:()=>String(++id),
    read:()=>structuredClone(saved),write:(s:any)=>{saved=structuredClone(s)},send,today:()=>day
  })
  return {start,send,next:()=>{day='2026-12-31'},body:()=>JSON.parse((send.mock.lastCall as any)[1].body)}
}
afterEach(()=>vi.useRealTimers())
it('stays silent by default and forgets the ID on opt out',async()=>{
  const f=fixture(),a=f.start()
  a.update('active');a.update('model','private name');await a.flush()
  expect(f.send).not.toHaveBeenCalled()
  a.consent(true);a.update('model','private name');await a.flush()
  expect(f.body().models).toEqual(['Other local'])
  const id=f.body().id
  a.consent(false);a.update('yuri');await a.flush()
  expect(f.send).toHaveBeenCalledTimes(1)
  expect(f.start().enabled()).toBe(false)
  a.consent(true);await a.flush()
  expect(f.body().id).not.toBe(id)
})
it('deduplicates daily activity, preserves consent on updates and ignores background-only launches',async()=>{
  const f=fixture(),a=f.start()
  a.consent(true);a.update('yuri');await a.flush()
  const b=f.start()
  b.update('active');await b.flush()
  expect(f.send).toHaveBeenCalledTimes(1)
  f.next()
  const c=f.start('2.0.2-beta.28')
  c.ready(4523);c.update('failed');await c.flush()
  expect(f.send).toHaveBeenCalledTimes(1)
  c.update('active');c.update('model','API');c.update('crashed');await c.flush()
  expect(f.body()).toMatchObject({id:'1',startup:4523,models:['API'],failed:true,crashed:true,yuri:false,upgraded:true})
})
it('retries offline and cancels scheduled delivery when disabled',async()=>{
  vi.useFakeTimers()
  const f=fixture(),a=f.start()
  f.send.mockRejectedValueOnce(Error())
  a.consent(true);await a.flush()
  await vi.advanceTimersByTimeAsync(125000)
  expect(f.send).toHaveBeenCalledTimes(2)
  a.update('model','API');a.consent(false)
  await vi.advanceTimersByTimeAsync(3600000)
  expect(f.send).toHaveBeenCalledTimes(2)
})
