import {afterEach,expect,it,vi} from 'vitest'
import {debugFile} from '../lib/local-debug'
import {mkdtemp,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
const {controller}=require('./dictation.cjs')
const {project,checkSyntax}=require('./project.cjs')

afterEach(()=>{vi.useRealTimers()})
function voice(text:string){
 const native=vi.fn(async(_q:{op:string})=>({pid:22,key:'field'}))
 const paint=vi.fn(async()=>{})
 const session=controller({native,available:()=>true,capture:()=>({done:Promise.resolve({text})}),paint,hide:vi.fn(),
   keys:{register:()=>true,unregister:vi.fn()}})
 return {native,session}
}
it('requires review even for a command-like phrase and only sends literal text',async()=>{
 vi.useFakeTimers()
 const {native,session}=voice('Open calculator')
 await session.press()
 await session.press()
 expect(native).toHaveBeenCalledTimes(1)
 vi.advanceTimersByTime(800)
 await session.press()
 expect(native.mock.calls[1][0]).toEqual({op:'dictationInsert',pid:22,key:'field',text:'Open calculator'})
})
it.each(['a\nb','x'.repeat(241),''])('does not type unsafe or empty phrases',async text=>{
 vi.useFakeTimers()
 const {native,session}=voice(text)
 await session.press();vi.advanceTimersByTime(800);await session.press()
 expect(native.mock.calls.every(([q])=>q.op==='dictationTarget')).toBe(true)
 session.stop()
})
it('expires a preview and cancels stale insertion',async()=>{
 vi.useFakeTimers()
 const {native,session}=voice('A new thought')
 await session.press()
 vi.advanceTimersByTime(16001)
 await session.press()
 expect(native.mock.calls.every(([q])=>q.op==='dictationTarget')).toBe(true)
 session.stop()
})
it('uses the original test for each repair, bypasses execution on syntax errors and stops on success',async()=>{
 const generate=vi.fn().mockResolvedValueOnce('function add(').mockResolvedValueOnce('function add(a,b){return a+b}')
 const example=vi.fn().mockResolvedValueOnce('incorrect').mockResolvedValueOnce('')
 const test='add(1,2)===3'
 const result=await debugFile({generate,example,test,file:'lib.js',source:'function add(a,b){return a-b}',signal:new AbortController().signal,
  syntax:async s=>checkSyntax('lib.js',s),report:vi.fn()})
 expect(result.attempt).toBe(2)
 expect(example.mock.calls.map(v=>v[1])).toEqual([test,test])
 expect(result.draft).toContain('a+b')
})
it('uses a hard retry budget and respects cancellation',async()=>{
 const c=new AbortController(),generate=vi.fn(async (_s:string,_e:string,n:number)=>'{'+n)
 const opts={generate,test:'',file:'bad.json',source:'{',signal:c.signal,syntax:async(s:string)=>checkSyntax('bad.json',s),report:vi.fn()}
 await expect(debugFile(opts)).rejects.toThrow(/three attempts/)
 expect(generate).toHaveBeenCalledTimes(3)
 c.abort()
 await expect(debugFile(opts)).rejects.toThrow()
 expect(generate).toHaveBeenCalledTimes(3)
})
it('indexes meaning without keyword overlap, updates only changed vectors and forgets them',async()=>{
 const root=await mkdtemp(join(tmpdir(),'x1-meaning-'))
 const embed=vi.fn(async (rows:string[])=>rows.map(s=>/cats|feline/i.test(s)?[1,0]:[0,1]))
 const encoder=async()=>({embed,close:vi.fn()})
 try{
  await writeFile(join(root,'one.txt'),'cats')
  await writeFile(join(root,'two.txt'),'juice')
  await writeFile(join(root,'keys.txt'),'cats')
  const repo=await project(root,root,undefined,encoder)
  await repo.refresh()
  expect(await repo.embedIndex()).toBe(2)
  await repo.refresh();await repo.embedIndex()
  expect(embed).toHaveBeenCalledTimes(2)
  expect(await repo.query('feline')).toHaveLength(0)
  expect((await repo.query('feline',true)).map((r:{file:string})=>r.file)).toEqual(['one.txt'])
  await writeFile(join(root,'one.txt'),'trees')
  await expect(repo.query('feline',true)).rejects.toThrow(/changed/)
  await repo.refresh();await repo.embedIndex()
  expect(await repo.query('feline',true)).toHaveLength(0)
  await repo.forget()
  expect(repo.count()).toBe(0)
 }finally{await rm(root,{recursive:true,force:true})}
})
