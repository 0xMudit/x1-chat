import { EventEmitter } from 'node:events'
import type { spawn } from 'node:child_process'
import { PassThrough } from 'node:stream'
import { expect, it, vi } from 'vitest'
import startup from './startup.cjs'

const starter = {id:'starter'}
const saved = {id:'chosen', files:[{name:'a',bytes:42},{name:'b',bytes:12}]}
const options = {starter,saved,storage:'models',free:4*1024**3,validFile:async()=>true}

it('loads the saved model directly only after verifying every file',async()=>{
  const validFile=vi.fn(async()=>true)
  expect(await startup.initialModel({...options,validFile})).toBe(saved)
  expect(validFile).toHaveBeenCalledTimes(2)
})
it('falls back on insufficient memory, invalid or unreadable files and missing selections',async()=>{
  for(const change of [{free:0},{saved:undefined},{saved:starter},
    {validFile:async(name:string)=>!name.endsWith('b')},
    {validFile:async()=>{throw Error('unavailable')}}]){
    expect(await startup.initialModel({...options,...change})).toBe(starter)
  }
})

function fixture(){
  const child=Object.assign(new EventEmitter(),{
    stdin:new PassThrough(),stdout:new PassThrough(),pid:123,exitCode:null,kill:vi.fn()
  })
  const cancel=vi.fn(),fallback=vi.fn(),visible=vi.fn()
  const launch=vi.fn(()=>child)
  const loader=startup.nativeLoader({runtime:'engine',cancel,fallback,visible,launch:launch as unknown as typeof spawn,version:'v2.0.2-beta.99'})
  return {loader,child,cancel,fallback,visible,launch}
}
it('passes the running version before first paint',()=>{
  const {launch,loader}=fixture()
  expect(launch).toHaveBeenCalledWith(expect.stringMatching(/X1Loader.exe$/),['v2.0.2-beta.99'],expect.anything())
  loader!.close()
})
it('reports real progress and closes after handoff without cancelling chat',()=>{
  const {child,loader,cancel,visible,fallback}=fixture()
  child.stdout.write('visi')
  child.stdout.write('ble\r\n')
  expect(visible).toHaveBeenCalledOnce()
  loader!.update('Verifying…')
  loader!.update('Download\nmodel',.74)
  expect(child.stdin.read().toString()).toBe(':Verifying…\n74:Download model\n')
  loader!.close()
  child.emit('exit',0)
  expect(child.stdin.writableEnded).toBe(true)
  expect(cancel).not.toHaveBeenCalled()
  expect(fallback).not.toHaveBeenCalled()
})
it('handles an explicit user close separately from a failed child',()=>{
  const {child,cancel,fallback}=fixture()
  child.emit('exit',2)
  expect(cancel).toHaveBeenCalledOnce()
  expect(fallback).not.toHaveBeenCalled()
})
it('falls back once if the loader is missing or crashes',()=>{
  const {child,fallback,cancel}=fixture()
  child.emit('error',Error('ENOENT'))
  child.emit('exit',1)
  expect(fallback).toHaveBeenCalledOnce()
  expect(cancel).not.toHaveBeenCalled()
})
it('bounds the wait for native first paint',()=>{
  vi.useFakeTimers()
  try {
    const {child,fallback}=fixture()
    vi.advanceTimersByTime(6001)
    expect(child.kill).toHaveBeenCalledOnce()
    expect(fallback).toHaveBeenCalledOnce()
  }finally{vi.useRealTimers()}
})

it('transfers a fragmented Unicode draft on close only once',async()=>{
  const {child,loader}=fixture()
  child.stdout.write('visible\n')
  const claimed=loader!.takeDraft()
  loader!.close()
  const bytes=Buffer.from('draft:Hello 🌅 नमस्ते\n')
  child.stdout.write(bytes.subarray(0,14))
  child.stdout.write(bytes.subarray(14))
  child.emit('close',0)
  expect(await claimed).toBe('Hello 🌅 नमस्ते')
  expect(await loader!.takeDraft()).toBe('')
})
