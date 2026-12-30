import { EventEmitter } from 'node:events'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { describe, expect, it, vi } from 'vitest'

// Run the actual sandbox preload with a tiny stand-in for the dock document.
function mount() {
  const ipc = Object.assign(new EventEmitter(), { send:vi.fn() })
  function element() {
    return { value:'', disabled:false, readOnly:false, textContent:'', onclick:vi.fn(),
      onsubmit:vi.fn(), addEventListener:vi.fn() }
  }
  const nodes:Record<string,ReturnType<typeof element>>={}
  const get=(id:string)=>nodes[id]??=element()
  runInNewContext(readFileSync('desktop/yuri-dock.cjs','utf8'),{
    require:()=>({ipcRenderer:ipc}),
    document:{body:{dataset:{}},getElementById:get},
    window:{addEventListener:(_:string,init:()=>void)=>init()},
  })
  const input=(text:string)=>{
    get('prompt').value=text
    get('prompt').addEventListener.mock.calls[0][1]()
  }
  const submit=()=>get('ask').onsubmit({preventDefault:vi.fn()})
  const state=(busy:boolean)=>ipc.emit('yuri:status',null,{busy,expanded:true,live:true})
  state(false)
  return {ipc,get,input,submit,state}
}

describe('Yuri background panel',()=>{
  it('pauses voice for a draft, then releases it on clear',()=>{
    const {ipc,input}=mount()
    input('a')
    input('abc')
    input('')
    expect(ipc.send.mock.calls).toEqual([['yuri:dock','draft',true],['yuri:dock','draft',false]])
  })

  it('preserves a rejected prompt and prevents duplicate submissions until accepted',()=>{
    const {ipc,get,input,submit,state}=mount()
    input('what time is it')
    submit()
    state(false)
    submit()
    expect(ipc.send.mock.calls.filter(call=>call[1]==='prompt')).toHaveLength(1)
    expect(get('prompt').readOnly).toBe(true)
    ipc.emit('yuri:accepted',null,false)
    expect(get('prompt').value).toBe('what time is it')
    expect(get('prompt').readOnly).toBe(false)
    submit()
    ipc.emit('yuri:accepted',null,true)
    expect(get('prompt').value).toBe('')
    expect(ipc.send).toHaveBeenLastCalledWith('yuri:dock','draft',false)
  })

  it('keeps stop available during a task and blocks another prompt',()=>{
    const {ipc,get,input,submit,state}=mount()
    state(true)
    input('test')
    submit()
    expect(get('prompt').value).toBe('test')
    expect(get('voice').disabled).toBe(true)
    get('stop').onclick()
    expect(ipc.send).toHaveBeenLastCalledWith('yuri:dock','stop')
    expect(ipc.send.mock.calls.some(call=>call[1]==='prompt')).toBe(false)
  })
})
