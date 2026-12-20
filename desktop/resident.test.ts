import { EventEmitter } from 'node:events'
import { mkdtempSync, rmdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect,it,vi } from 'vitest'
import { resident } from './resident.cjs'

it('serves desktop preferences in a smoke test without activating system hooks',()=>{
  const app={getPath:()=>tmpdir(),isPackaged:false}
  const webContents={mainFrame:{url:'http://127.0.0.1:6789/'}}
  const win=Object.assign(new EventEmitter(),{webContents})
  const ipcMain={handle:vi.fn(),removeHandler:vi.fn()}
  resident(win,'http://127.0.0.1:6789',{},'icon',{app,ipcMain} as unknown as typeof import('electron'),true)
  const request=ipcMain.handle.mock.calls[0][1]
  expect(request({sender:webContents,senderFrame:webContents.mainFrame},{tray:true})).toMatchObject({startup:false,tray:false})
  win.emit('closed')
  expect(ipcMain.removeHandler).toHaveBeenCalledWith('x1:desktop')
})

it('keeps startup opt-in, rejects other frames, reports collisions and releases all hooks',()=>{
  const root=mkdtempSync(join(tmpdir(),'x1-tray-'))
  let startup=false
  const app=Object.assign(new EventEmitter(),{
    getPath:()=>root,isPackaged:true,
    getLoginItemSettings:()=>({openAtLogin:startup}),
    setLoginItemSettings:vi.fn(({openAtLogin})=>{startup=openAtLogin}),
  })
  const webContents=Object.assign(new EventEmitter(),{send:vi.fn(),mainFrame:{url:'http://127.0.0.1:6789/'}})
  const win=Object.assign(new EventEmitter(),{webContents,isDestroyed:()=>false,isFocused:()=>true,hide:vi.fn()})
  const session={activate:vi.fn(),restore:vi.fn(),stop:vi.fn()}
  const ipcMain={handle:vi.fn(),removeHandler:vi.fn()}
  const powerMonitor=new EventEmitter()
  const globalShortcut={register:vi.fn((key:string)=>!key.includes('Space')),unregister:vi.fn()}
  class Tray extends EventEmitter { setToolTip=vi.fn();destroy=vi.fn() }
  resident(win,'http://127.0.0.1:6789',session,'icon',{app,powerMonitor,Tray,ipcMain,globalShortcut} as unknown as typeof import('electron'))
  const request=ipcMain.handle.mock.calls[0][1]
  const event={sender:webContents,senderFrame:webContents.mainFrame}
  expect(request(event)).toMatchObject({startup:false,tray:false,unavailable:['Ctrl+Alt+Space']})
  expect(()=>request({...event,senderFrame:{}},{startup:true})).toThrow()
  expect(app.setLoginItemSettings).not.toHaveBeenCalled()
  expect(request(event,{startup:true,tray:true})).toMatchObject({startup:true,tray:true})
  expect(app.setLoginItemSettings).toHaveBeenCalledWith({path:process.execPath,args:['--tray'],openAtLogin:true})
  win.emit('close',{preventDefault:vi.fn()})
  expect(win.hide).toHaveBeenCalled()
  webContents.emit('did-finish-load')
  const activate=globalShortcut.register.mock.calls[0] as unknown as [string,()=>void]
  powerMonitor.emit('lock-screen')
  activate[1]()
  expect(session.activate).not.toHaveBeenCalled()
  powerMonitor.emit('unlock-screen')
  activate[1]()
  expect(session.activate).toHaveBeenCalledWith('prompt')
  expect(request(event,{startup:false,tray:false})).toMatchObject({startup:false,tray:false})
  app.emit('before-quit')
  expect(globalShortcut.unregister).toHaveBeenCalledWith('Control+Shift+Y')
  expect(powerMonitor.listenerCount('lock-screen')).toBe(0)
  rmdirSync(root)
})
