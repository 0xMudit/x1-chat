import { expect, it, vi } from 'vitest'
import { openWorkspace } from './startup.cjs'
import { idleMode } from './care.cjs'

function fixture(early = true) {
  let finish!: () => void
  let fail!: (error: Error) => void
  const boot = new Promise<void>((resolve, reject) => { finish = resolve; fail = reject })
  const engine = {} as { initialized: Promise<boolean> }
  const open = vi.fn(async () => {})
  const offline = vi.fn()
  const closing = vi.fn(() => false)
  const started = openWorkspace({ engine, early, initialize: () => boot, open, offline, closing })
  return { open, offline, closing, started, engine, finish, fail }
}

it('opens existing workspaces while local inference is still gated', async () => {
  const f = fixture()
  expect(f.open).toHaveBeenCalledOnce()
  const ready = vi.fn()
  void f.engine.initialized.then(ready)
  await Promise.resolve()
  expect(ready).not.toHaveBeenCalled()
  f.finish()
  await f.started
  expect(ready).toHaveBeenCalledWith(true)
  expect(f.open).toHaveBeenCalledOnce()
  expect(f.offline).not.toHaveBeenCalled()
})

it('keeps the first download and smoke tests behind the startup loader', async () => {
  const f = fixture(false)
  expect(f.open).not.toHaveBeenCalled()
  f.finish()
  await f.started
  expect(f.open).toHaveBeenCalledOnce()
  const failed = fixture(false)
  failed.fail(new Error('Download interrupted'))
  await expect(failed.started).rejects.toThrow('Download interrupted')
  expect(failed.open).not.toHaveBeenCalled()
})

it('retains the workspace on engine failure without reporting a false ready state', async () => {
  const f = fixture()
  const error = new Error('Out of memory')
  f.fail(error)
  await f.started
  expect(await f.engine.initialized).toBe(false)
  expect(f.offline).toHaveBeenCalledWith(error)
})

it('does not reopen or show errors during shutdown', async () => {
  for (const early of [true, false]) {
    const f = fixture(early)
    f.closing.mockReturnValue(true)
    f.fail(new Error('Closing'))
    await f.started
    expect(f.open).toHaveBeenCalledTimes(early ? 1 : 0)
    expect(f.offline).not.toHaveBeenCalled()
  }
})

it('defaults to automatic idle release on small PCs and respects explicit choices', () => {
  for (const gb of [4, 6, 8, 16, 32]) {
    expect(idleMode(undefined, gb * 2 ** 30)).toBe(gb <= 8 ? 1 : 0)
    for (const value of [0, 1, 5, 15, 30]) expect(idleMode(value, gb * 2 ** 30)).toBe(value)
  }
})

const {followUpSpeech} = require('./yuri.cjs')
it('only reuses a matching recognizer within a live English voice session', async () => {
  let live = true
  let free = 1024 ** 3
  const start = vi.fn(() => true)
  const cancel = vi.fn()
  const launch = vi.fn((input, _ready, prepared) => {
    prepared?.()
    return { begin:start, cancel, done:input.prepare ? new Promise(()=>{}) : Promise.resolve({text:'Test'}) }
  })
  const pool = followUpSpeech(() => live, launch, () => free)
  const input = {mode:'listen',commands:['test']}
  await pool.capture(input).done
  expect(start).not.toHaveBeenCalled()
  expect(launch).toHaveBeenCalledTimes(2)
  pool.capture(input)
  expect(start).toHaveBeenCalledOnce()
  await pool.capture(input).done
  await pool.capture({...input,device:'other'}).done
  expect(cancel).toHaveBeenCalledOnce()
  pool.clear()
  expect(cancel).toHaveBeenCalledTimes(2)
  launch.mockClear()
  live = false
  await pool.capture(input).done
  live = true
  await pool.capture({...input,pcm:true}).done
  await pool.capture({...input,dictate:true}).done
  free = 1
  await pool.capture(input).done
  expect(launch).toHaveBeenCalledTimes(4)
})

it('wakes a sleeping worker once without sending the draft or generating a reply', async () => {
  const {wakeOnInput} = require('./engine.cjs')
  const engine = {url:'http://127.0.0.1:1234', key:'test', child:{exitCode:null}, idle:1}
  const request = vi.fn().mockResolvedValue({ok:true,json:async()=>({is_sleeping:true})})
  let now = 0
  const wake = wakeOnInput(engine,request,()=>now)
  await Promise.all([wake(),wake()])
  await wake()
  expect(request).toHaveBeenCalledTimes(2)
  expect(request.mock.calls[1][0]).toBe(engine.url+'/tokenize')
  expect(JSON.parse(request.mock.calls[1][1].body)).toEqual({content:'x'})
  now += 30001
  request.mockResolvedValue({ok:true,json:async()=>({is_sleeping:false})})
  await wake()
  expect(request).toHaveBeenCalledTimes(3)
  engine.idle=0
  now += 30001
  await wake()
  expect(request).toHaveBeenCalledTimes(3)
})
