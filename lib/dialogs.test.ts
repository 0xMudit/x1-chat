import {it,expect,vi,afterEach} from 'vitest'
import {confirmAction,requestText,usePopups} from './dialogs'

afterEach(()=>{vi.unstubAllGlobals();usePopups.setState({queue:[]})})
it('queues decisions and resolves only the intended caller',async()=>{
  vi.stubGlobal('window',{})
  const first=confirmAction('Replace?', 'Replace')
  const second=requestText('Template','Save','Type here')
  const [a,b]=usePopups.getState().queue
  a.finish(0,'')
  expect(await first).toBe(false)
  expect(usePopups.getState().queue).toEqual([b])
  b.finish(1,'New template')
  expect(await second).toBe('New template')
  expect(usePopups.getState().queue).toEqual([])
})
it('dismisses an aborted search without approval',async()=>{
  vi.stubGlobal('window',{})
  const ctrl=new AbortController()
  const ask=confirmAction('Search?', 'Search', {}, ctrl.signal)
  ctrl.abort()
  expect(await ask).toBe(false)
  expect(usePopups.getState().queue).toEqual([])
})
