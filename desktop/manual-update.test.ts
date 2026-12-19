import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve, dirname } from 'node:path'
import { runInNewContext } from 'node:vm'
import { expect, it, vi } from 'vitest'

// Exercise the real check handler without starting Electron, installing or touching user data.
function setup(){
  const file = resolve('desktop/updater.cjs')
  const load = createRequire(file)
  const webContents = {mainFrame:{},send:vi.fn()}
  const event = {sender:webContents,senderFrame:webContents.mainFrame}
  const handlers:Record<string,(action:typeof event)=>{status:string}> = {}
  const app = {getPath:()=>'.',getVersion:()=>'2.0.2-beta.8',isPackaged:true,once:vi.fn(),quit:vi.fn()}
  const ipcMain = {handle:(name:string,fn:typeof handlers[string])=>{handlers[name]=fn}}
  const fetch = vi.fn()
  const timers = vi.fn(()=>({unref:vi.fn()}))
  const context = {
    __dirname:dirname(file),module:{exports:{initUpdater:vi.fn()}},
    process:{platform:'win32',env:{},execPath:process.execPath},
    require:(id:string)=>id==='electron'?{app,ipcMain}:load(id),
    console:{warn:vi.fn()},Buffer,AbortController,clearTimeout,setTimeout:timers,setInterval:timers,fetch,
  }
  runInNewContext(readFileSync(file,'utf8'),context)
  context.module.exports.initUpdater({webContents,isDestroyed:()=>false})
  const check=()=>handlers['updater:check'](event)
  const state=()=>handlers['updater:get-state'](event)
  return {check,state,fetch,app,handlers,event}
}

const current={url:'https://api.github.com/releases',ok:true,body:[Buffer.from('[]')]}

it('checks on demand, merges concurrent requests and never restarts for a check', async()=>{
  const {check,state,fetch,app}=setup()
  fetch.mockResolvedValue(current)
  expect(check().status).toBe('checking')
  check()
  expect(fetch).toHaveBeenCalledTimes(1)
  await vi.waitFor(()=>expect(state()).toMatchObject({status:'current',currentVersion:'2.0.2-beta.8'}))
  expect(app.quit).not.toHaveBeenCalled()
})

it('shows an offline error, then accepts a retry',async()=>{
  const {check,state,fetch}=setup()
  fetch.mockRejectedValueOnce(Error('offline')).mockResolvedValueOnce(current)
  check()
  await vi.waitFor(()=>expect(state().status).toBe('error'))
  check()
  await vi.waitFor(()=>expect(state().status).toBe('current'))
  expect(fetch).toHaveBeenCalledTimes(2)
})

it('ignores requests from other frames',()=>{
  const {handlers,fetch,event}=setup()
  handlers['updater:check']({...event,senderFrame:{}})
  expect(fetch).not.toHaveBeenCalled()
})
