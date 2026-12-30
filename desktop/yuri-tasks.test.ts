import { expect,it,vi,describe } from 'vitest'
import {workspace,parseTask,modelPlan,resolveControl,validatePlan} from './yuri-tasks.cjs'

const apps=[{title:'Notes',pid:1,handle:10},{title:'Mail',pid:2,handle:20}]
const field={id:1,key:'field',kind:'Edit',name:'Message',editable:true,readable:true}
const submit={id:2,key:'button',kind:'Button',name:'Send'}
const controls=[field,submit]
const view={controls}
function setup(approved=false){
  const invoke=vi.fn(async (q:{op:string})=>q.op==='inspect'?view:q.op==='read'?{text:'hello'}:{ok:true})
  const confirm=vi.fn(async()=>approved)
  const progress=vi.fn()
  const model=vi.fn(async()=>'[{"op":"click","app":2,"id":2}]')
  const manager=workspace({apps,invoke,launch:vi.fn(),confirm,progress,model})
  return {manager,invoke,confirm,progress,model}
}
describe('hands-free tasks',()=>{
  it('checks previous writes before resuming without replaying them',async()=>{
    const {manager,invoke}=setup(true)
    invoke.mockResolvedValueOnce(view).mockResolvedValueOnce({ok:true}).mockRejectedValueOnce(Error('Window hidden'))
    const result=await manager.run('type hello into Message in app one then click Send in app two')
    expect(result.resumable).toBe(true)
    const resumed=await manager.run('resume task')
    expect(resumed.log).toHaveLength(2)
    expect(invoke.mock.calls.map(([q])=>q.op)).toEqual(['inspect','write','inspect','inspect','read','inspect','invoke','inspect'])
    expect((await manager.run('resume task')).error).toContain('No unfinished')
  })
  it('retries a busy scan once but does not retry the action',async()=>{
    const {manager,invoke}=setup(true)
    invoke.mockRejectedValueOnce(Error('Window busy'))
    await manager.run('click Send in app two')
    expect(invoke.mock.calls.map(([q])=>q.op)).toEqual(['inspect','inspect','invoke','inspect'])
  })
  it('waits between steps and never replays a write when resumed',async()=>{
    const {manager,invoke,progress}=setup(true)
    progress.mockImplementationOnce(()=>manager.pause(true))
    const running=manager.run('type hello into Message in app one then click Send in app two')
    const count=(op:string)=>invoke.mock.calls.filter(([q])=>q.op===op).length
    await vi.waitFor(()=>expect(count('write')).toBe(1))
    expect(count('invoke')).toBe(0)
    manager.pause(false)
    await running
    expect([count('write'),count('invoke')]).toEqual([1,1])
  })
  it('routes switches, field transfers and commands using app names and numbers',()=>{
    const plan=parseTask('Yuri, switch to Notes then type hello into Message then copy Message from app one to Message in app two then click Send',apps)
    expect(plan?.map((s:{app:number;op:string})=>[s.app,s.op])).toEqual([[1,'focus'],[1,'write'],[1,'read'],[2,'paste'],[2,'click']])
    expect(parseTask('Summarize app one then paste into app two',apps)).toMatchObject([{app:1,op:'describe'},{app:2,op:'paste'}])
    expect(parseTask('In Mail type hello into Message',apps)).toMatchObject([{app:2,op:'write',text:'hello'}])
  })
  it('rejects unknown, ambiguous and out-of-scope windows',()=>{
    expect(()=>parseTask('switch to app seven',apps)).toThrow()
    expect(()=>parseTask('open powershell',apps)).toThrow()
    expect(()=>parseTask('switch to Notes',[apps[0],apps[0]])).toThrow()
    expect(()=>parseTask('switch to app 3',apps)).toThrow()
  })
  it('prefers the actual field to its static label and refuses two matching fields',()=>{
    const read={op:'read',target:'Message'}
    expect(resolveControl([field,{...field,kind:'Text',editable:false}],read)).toBe(field)
    expect(()=>resolveControl([field,{...field,key:'other'}],read)).toThrow(/Multiple/)
  })
  it('rejects unsafe, invented and excessive actions before executing any',()=>{
    for(const plan of [[{app:1,op:'paste',target:''}],[{app:1,op:'write',target:'',text:'other'}],Array(17).fill({app:1,op:'focus',target:''})]){
      expect(()=>validatePlan(plan,apps,'hello')).toThrow()
    }
    for(const item of [{app:1,id:1,op:'write',text:'invented'},{app:2,id:2,op:'paste'},{app:1,id:1,op:'shell'},{app:6,id:2,op:'click'}]){
      expect(()=>modelPlan(JSON.stringify([item]),[view,view],apps,'hello')).toThrow()
    }
  })
  it('runs a verified transfer with fresh scans and no clipboard or model',async()=>{
    const {manager,invoke,model,confirm}=setup()
    expect(await manager.prepare()).toEqual([{controls:2,fields:1},{controls:2,fields:1}])
    expect(manager.commands()).toContain('copy Message from app one to Message in app two')
    invoke.mockClear()
    const result=await manager.run('copy Message from app one to Message in app two')
    expect(result.log).toHaveLength(2)
    expect(invoke.mock.calls.map(([q])=>q.op)).toEqual(['inspect','read','inspect','write'])
    expect(invoke.mock.calls.at(-1)?.[0]).toMatchObject({pid:2,key:'field',text:'hello'})
    expect(model).not.toHaveBeenCalled()
    expect(confirm).not.toHaveBeenCalled()
  })
  it('asks for consequential clicks and stops at refusal',async()=>{
    const {manager,invoke,confirm}=setup()
    const result=await manager.run('click Send in app two then type hello into Message in app one')
    expect(result.error).toContain('cancelled')
    expect(confirm).toHaveBeenCalledTimes(1)
    expect(invoke).toHaveBeenCalledTimes(1)
  })
  it('requires review of generated plans',async()=>{
    const {manager,invoke,model,confirm}=setup()
    await manager.run('Task: I want the button in Mail')
    expect(model).toHaveBeenCalledOnce()
    expect(confirm).toHaveBeenCalledOnce()
    expect(invoke.mock.calls.every(([q])=>q.op==='inspect')).toBe(true)
  })
  it('aborts during approval and never clicks afterwards',async()=>{
    const {manager,invoke,confirm}=setup()
    confirm.mockImplementationOnce(async()=>{manager.stop();return true})
    await expect(manager.run('click Send in app two')).rejects.toThrow()
    expect(invoke.mock.calls.some(([q])=>q.op==='invoke')).toBe(false)
  })
  it('does not repeat a write on failure',async()=>{
    const {manager,invoke}=setup()
    invoke.mockResolvedValueOnce(view).mockRejectedValueOnce(Error('app changed'))
    const result=await manager.run('type hello into Message in app one then click Send in app two')
    expect(result.error).toContain('app changed')
    expect(invoke.mock.calls.map(([q])=>q.op)).toEqual(['inspect','write'])
  })
})
