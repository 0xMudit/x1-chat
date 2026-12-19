import { describe, expect, it, vi } from 'vitest'
import { instructions, session, validate } from './yuri-actions.cjs'
import { readPlan } from '../components/yuri-model'

const controls=[
  {id:1,key:'abc',kind:'Edit',editable:true,name:'Message'},
  {id:2,key:'def',kind:'Button',editable:false,name:'Apply'},
]
const steps=[{op:'click',id:1},{op:'type',id:1,text:'Hi'},{op:'click',id:2}]
async function setup(){
  const invoke=vi.fn(async (request:{op:string})=>{
    if(request.op==='list')return {windows:[{title:'Demo',pid:1,handle:123}]}
    if(request.op==='scan')return {controls,image:'jpeg'}
    return {ok:true}
  })
  const desktop=session(invoke)
  const [target]=await desktop.list()
  const view=await desktop.scan(target.token)
  invoke.mockClear()
  return {desktop,invoke,view,target}
}

describe('Yuri window actions',()=>{
  it('links spoken commands and resolves control numbers',()=>{
    expect(instructions('Hey Yuri, click Message then type "Hi" and then press number two.',controls)).toEqual(steps)
    expect(instructions('Task: fill in Message with Hi then click Apply',controls)).toEqual(steps.slice(1))
    expect(instructions('Task: Put hello into the Message field and select Apply',controls)).toEqual([{op:'type',id:1,text:'hello'},steps[2]])
    expect(instructions('point at #2',controls)).toEqual([{op:'move',id:2}])
    expect(instructions('enter Hi into Message',controls)).toEqual([steps[1]])
    expect(instructions('run a program',controls)).toBeNull()
  })
  it('refuses ambiguous controls and excessive plans',()=>{
    expect(()=>instructions('click Apply',[...controls,controls[1]])).toThrow(/unique/)
    expect(()=>instructions(Array(9).fill('click Apply').join(' then '),controls)).toThrow(/eight/)
  })
  it('rejects invalid operations, targets, multiline input, and control characters',()=>{
    for(const step of [{op:'run',id:2},{op:'click',id:4},{op:'type',id:2,text:'hi'},
      ...['','a\nb','\u202e','x'.repeat(501)].map(text=>({op:'type',id:1,text}))]) {
      expect(()=>validate([step],controls)).toThrow()
    }
  })
  it('only accepts model steps on known controls with text supplied in the task',()=>{
    expect(readPlan(JSON.stringify(steps),controls,'Write Hi')).toEqual(steps)
    for(const raw of ['{}','[]','bad','[{"id":1,"op":"run"}]',JSON.stringify(steps)]) {
      expect(()=>readPlan(raw,controls,'Write Bye')).toThrow()
    }
  })
  it('binds an approved plan to a single use window and never accepts renderer keys',async()=>{
    const {desktop,invoke,view,target}=await setup()
    expect(desktop.labels()).toContain('click number two')
    expect(target).not.toHaveProperty('handle')
    expect(view.controls[0]).not.toHaveProperty('key')
    const progress=vi.fn()
    const result=await desktop.execute(view.id,[{...steps[0],key:'fake'},...steps.slice(1)],async()=>true,progress)
    expect(result.completed).toBe(3)
    expect(progress.mock.calls).toEqual([[0],[1],[2]])
    expect(invoke.mock.calls[0][0]).toMatchObject({pid:1,handle:123,key:'abc',activate:true})
    expect(invoke.mock.calls[1][0]).toMatchObject({activate:false,text:'Hi'})
    await expect(desktop.execute(view.id,steps,()=>true,progress)).rejects.toThrow(/Refresh/)
  })
  it('never acts after refusal or stop during approval',async()=>{
    const {desktop,invoke,view}=await setup()
    expect(await desktop.execute(view.id,steps,()=>false,vi.fn())).toEqual({cancelled:true})
    await expect(desktop.execute(view.id,steps,()=>{desktop.reset();return true},vi.fn())).rejects.toThrow()
    expect(invoke).not.toHaveBeenCalled()
  })
  it('stops between steps and invalidates the window token',async()=>{
    const {desktop,invoke,view,target}=await setup()
    invoke.mockImplementationOnce(async()=>{desktop.reset();return {ok:true}})
    await expect(desktop.execute(view.id,steps,()=>true,vi.fn())).rejects.toThrow()
    await expect(desktop.scan(target.token)).rejects.toThrow()
    expect(invoke).toHaveBeenCalledTimes(1)
  })
  it('expires a plan even when the user leaves approval open',async()=>{
    const {desktop,invoke,view}=await setup()
    vi.useFakeTimers()
    try {
      await expect(desktop.execute(view.id,steps,()=>{vi.advanceTimersByTime(121000);return true},vi.fn())).rejects.toThrow(/Refresh/)
      expect(invoke).not.toHaveBeenCalled()
    } finally {vi.useRealTimers()}
  })
})
