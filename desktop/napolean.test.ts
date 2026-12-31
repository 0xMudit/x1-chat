import {afterEach,beforeEach,expect,it,vi} from 'vitest'
import {mkdtemp,mkdir,writeFile,rm,symlink,truncate} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {plan} from './napolean-plan.cjs'
import {attach,scan} from './napolean.cjs'
import {localHistory} from '../lib/online'

let root:string
const all={files:true,apps:true,web:true}
beforeEach(async()=>{root=await mkdtemp(join(tmpdir(),'x1-napolean-'))})
afterEach(async()=>{await rm(root,{force:true,recursive:true})})
function fixture(focused=true){
  const handlers:Record<string,(x?:unknown)=>Promise<any>>={}
  const openExternal=vi.fn(),launch=vi.fn(async()=>true),openPath=vi.fn()
  const runBrowserTask=vi.fn(async()=>({reply:'browser done'}))
  const runSharedTask=vi.fn(async()=>({reply:'shared done'}))
  attach({browserTasks:{runBrowserTask},session:{runSharedTask,handsFree:()=>true},app:{getPath:(name:string)=>name==='userData'?root:join(root,name)},win:{isFocused:()=>focused,once:vi.fn()},
    register:(name:string,fn:typeof handlers[string])=>{handlers[name]=fn},shell:{openExternal,openPath},voice:()=>false,launch})
  return {runBrowserTask,runSharedTask,openExternal,launch,run:handlers.napolean,access:handlers['napolean-access']}
}
it('recognizes the spoken example and explicit names',()=>{
  for(const q of ['go to my documets and tell me the pdf more than size of 10 mb','Hey Yuri, Napolean, find PDFs over 10 MB in Documents','/napolean list PDF files larger than 10 MB in Documents']){
    expect(plan(q)?.steps?.[0]).toMatchObject({folder:'documents',extensions:['pdf'],bytes:10000000,compare:'gt'})
  }
})
it('matches nested files, honors strict sizes and skips linked folders',async()=>{
  const a=fixture()
  await a.access(all)
  const sub=join(root,'documents','Nested')
  await mkdir(sub,{recursive:true})
  await mkdir(join(root,'elsewhere'))
  await symlink(join(root,'elsewhere'),join(sub,'shortcut'),'junction')
  for(const [name,size] of [['equal.pdf',10e6],['larger.PDF',11e6],['bad.txt',15e6],['../../elsewhere/private.pdf',12e6]] as const){
    const p=join(sub,name);await writeFile(p,'');await truncate(p,size)
  }
  const result=await a.run('Find PDFs over 10 MB in Documents')
  expect(result.reply).toContain('Found 1 matching file')
  expect(result.content).toContain('larger.PDF')
  expect(result.content).not.toMatch(/equal|bad.txt|private/)
  expect((await a.run('Find PDFs at least 10 MB in Documents')).reply).toContain('Found 2')
  expect((await a.run('List PDFs under 10 MB in Documents')).reply).toContain('Found 0')
  expect(a.openExternal).not.toHaveBeenCalled()
})
it('keeps access across restarts and preflights the whole request',async()=>{
  const a=fixture()
  expect((await a.access()).configured).toBe(false)
  await a.access({...all,files:false})
  const b=fixture()
  expect((await b.access()).files).toBe(false)
  expect((await b.run('Open Calculator then find PDFs in Documents')).reply).toContain('access')
  expect(b.launch).not.toHaveBeenCalled()
  await b.run('Open Calculator then open Paint')
  expect(b.launch.mock.calls).toEqual([['calculator'],['paint']])
  await b.access({...all,apps:false})
  await a.run('Open Calculator')
  expect(a.launch).not.toHaveBeenCalled()
})
it('uses a fixed search URL, forbids checkout and never sends file results',async()=>{
  const a=fixture()
  await a.run('go online and buy me a shoe')
  expect(a.openExternal).not.toHaveBeenCalled()
  await a.access(all)
  const r=await a.run('go online and buy me a shoe')
  expect(a.openExternal).toHaveBeenCalledWith('https://www.google.com/search?q=shoe&tbm=shop')
  expect(r.reply).toContain('No order was placed')
  for(const q of ['/napolean buy me shoes with credit card','/napolean open cmd','/napolean find PDFs in Documents then search for it','/napolean delete files','/napolean buy me https://example.org','/napolean open paint then run anything'])await a.run(q)
  expect(a.openExternal).toHaveBeenCalledTimes(1)
  expect(a.launch).not.toHaveBeenCalled()
})
it('does not convert general questions or prompts into tasks',()=>{
  for(const s of ['Hello','How can I buy shoes?','Write a story about PDFs in Documents','@store buy me shoes'])expect(plan(s)).toBeUndefined()
  expect(localHistory([{role:'user',content:'Find PDFs in Documents'},{role:'assistant',content:'file paths'},{role:'user',content:'next'}])).toEqual([{role:'user',content:'next'}])
})
it('blocks out-of-focus changes and interrupted scans',async()=>{
  const a=fixture(false)
  expect(()=>a.access(all)).toThrow()
  await expect(scan(root,{},AbortSignal.abort())).rejects.toThrow()
})

it('delegates explicit requests to reviewed browser and shared-window sessions only',async()=>{
  const a=fixture()
  await a.access(all)
  expect((await a.run('/napolean shared apps copy Message from app one to Message in app two')).reply).toBe('shared done')
  expect(a.runSharedTask).toHaveBeenCalledWith('copy Message from app one to Message in app two')
  expect((await a.run('Napolean browser task open example.org then read page')).reply).toBe('browser done')
  await a.run('Napolean browser task click checkout')
  await a.access({...all,web:false})
  await a.run('Napolean browser task open example.org then read page')
  expect(a.runBrowserTask).toHaveBeenCalledTimes(1)
})
