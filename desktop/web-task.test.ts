import {it,expect,vi} from 'vitest'
import {address,request,steps} from './web-plan.cjs'
import {locate,restricted} from './web-page.cjs'
import {automation} from './web-task.cjs'
import {isBrowserRequest} from '../lib/web-task'

const parse=(s:string)=>steps(request(s))
it.each(['Firefox','Chrome','Brave'])('supports named %s workflows',browser=>{
  const input='Hey Yuri, browser task in '+browser+', open example dot org then click Learn more then summarize then save notes'
  expect(isBrowserRequest(input)).toBe(true)
  expect(request(input)).toMatchObject({browser})
  expect(parse(input)).toEqual([{op:'open',url:'https://example.org/'},{op:'click',label:'Learn more'},{op:'summarize'},{op:'save notes'}])
})
it('reuses a task only when requested',()=>{
  expect(request('Continue browser then read page')).toMatchObject({resume:true})
  expect(request('close task browser')).toMatchObject({close:true})
  expect(()=>parse('Browser task: click Menu')).toThrow()
})
it('leaves ordinary prompts and the original research workflow alone',()=>{
  for(const text of ['Open Calculator','Write an essay about the browser','search google for cats','Go to Google and search urbanization and down the notes','Open Brave'])expect(request(text)).toBeUndefined()
})
it('accepts explicit tab, form and link actions',()=>{
  expect(parse('Open Chrome and go to example.org then type "Salt and then Pepper" into Query then press Enter then click the second result')).toEqual([
    {op:'open',url:'https://example.org/'},{op:'fill',value:'Salt and then Pepper',label:'Query'},{op:'press enter'},{op:'click',index:2,results:true}
  ])
  expect(parse('Continue browser: new tab example.org then previous tab then select Red from Color then check Large')).toHaveLength(4)
})
it.each(['not an address','localhost','about:blank','https://example.org:5000'])('rejects %s',url=>expect(()=>address(url)).toThrow())
it('rejects long plans and unsupported commands',()=>{
  expect(()=>parse('Continue browser: click Next'+' then click Next'.repeat(12))).toThrow()
  expect(()=>parse('Continue browser: reset the computer')).toThrow()
})
it('requires a unique match and separates results from arbitrary links',()=>{
  const list=[{kind:'link',labels:['Home'],url:'https://a.test'},{kind:'link',labels:['Article'],url:'https://a.test/blog',result:true}]
  expect(locate(list,{op:'click',index:1,results:true})?.i).toBe(1)
  expect(locate(list,{op:'click',label:'the Home link'})?.i).toBe(0)
  expect(()=>locate([...list,list[0]],{op:'click',label:'Home'})).toThrow(/Several/)
  expect(restricted('Place order')).toBe(true)
})
it('does not start a browser after cancellation',async()=>{
  const open=vi.fn()
  const task=automation({open,available:()=>[{name:'Chrome',file:'chrome.exe'}],driver:vi.fn(),progress:vi.fn(),dir:'.',infer:vi.fn(),choose:vi.fn(),approve:vi.fn()})
  expect((await task.run('Browser task in Chrome: open example.org then read page'))?.reply).toMatch(/cancelled/)
  expect(open).not.toHaveBeenCalled()
  expect((await task.run('Continue browser: read page'))?.reply).toMatch(/no active page/)
  expect((await task.run('Browser task in Firefox: open example.org'))?.reply).toMatch(/Could not find Firefox/)
})
