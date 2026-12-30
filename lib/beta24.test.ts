import {it,expect,vi,afterEach} from 'vitest'
import {mkdtemp,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {project} from '../desktop/project.cjs'
import {normalize} from '../desktop/multilingual.cjs'
import {branchRows} from '../components/Projects'
import {calendarEntry,wordDocument} from './calendar'
import {meter,reserve,estimate} from './usage'
import {summarizeBrief} from './brief'
import type {Chat} from '@/types'

afterEach(()=>{vi.unstubAllGlobals()})
it('escapes calendar fields, Unicode and Word control syntax',()=>{
 const data=calendarEntry('Test\r\nBEGIN:VALARM; '+ 'यूरी'.repeat(25),Date.UTC(2027,0,1),'test')
 expect(data.match(/BEGIN:VALARM/g)).toHaveLength(2)
 expect(data.match(/\r\nBEGIN:VALARM/g)).toHaveLength(1)
 expect(data).toContain('20270101T000000Z')
 expect(data.split('\r\n').every(line=>Buffer.byteLength(line)<=75)).toBe(true)
 expect(wordDocument('test {\\field}')).toContain('\\{\\\\field\\}')
})

it('bounds locally indexed data, ignores secret files and checks for changes',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'x1-index-'))
 try{
  const f=join(dir,'readme.md')
  await writeFile(f,'Seasonal fruit\nApples in spring.')
  await writeFile(join(dir,'secret.txt'),'Apples')
  const folder=await project(dir,dir)
  expect(await folder.build()).toEqual({count:1})
  expect(await folder.query('apples')).toMatchObject([{file:'readme.md',line:1}])
  await writeFile(f,'changed')
  await expect(folder.query('apples')).rejects.toThrow('changed')
  folder.clear()
  expect(await folder.query('apples')).toEqual([])
 }finally{await rm(dir,{recursive:true,force:true})}
})
it('rolls over without resetting preferences or sending an extra request',()=>{
 const first={...meter(),calls:3,limit:3,price:10,budget:1}
 expect(()=>reserve(first,30)).toThrow('limit')
 const next=meter(first,'2030-01')
 expect(next).toMatchObject({calls:0,input:0,limit:3,price:10})
 expect(estimate(reserve(next,50000))).toBe(.5)
 expect(()=>reserve(next,100000)).toThrow('budget')
})
it('keeps branches reachable after a deleted parent and avoids cycles',()=>{
 const chats=['c','b','a'].map(id=>({id} as Chat))
 expect(branchRows(chats,{c:'b',b:'a'}).map(r=>[r.item.id,r.depth])).toEqual([['a',0],['b',1],['c',2]])
 expect(branchRows(chats,{a:'deleted',b:'c',c:'b'})).toHaveLength(3)
})
it('recognizes mixed language commands without changing note contents',()=>{
 expect(normalize('Hey Yuri, समय बताओ')).toBe('what time is it')
 expect(normalize('note likho Test Draft')).toBe('Take a note: Test Draft')
 expect(normalize('जलवायु पर रिसर्च करो')).toBe('Deep research on जलवायु')
})
it('only attaches valid local source numbers and keeps source material on failure',async()=>{
 const brief='## Research brief\n\n### Background\n\n**[Apple](https://en.wikipedia.org/?curid=12)**\n\nApples are fruit.'
 const stub=vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({message:{content:'Fruit [1]\nBogus [2]'},done:true}))).mockRejectedValueOnce(Error())
 vi.stubGlobal('fetch',stub)
 const signal=new AbortController().signal
 const draft=await summarizeBrief('apple',brief,signal)
 expect(draft).toContain('[Source 1](https://en.wikipedia.org/?curid=12)')
 expect(draft).not.toContain('Bogus')
 expect(await summarizeBrief('apple',brief,signal)).toEqual(brief)
 expect(stub.mock.calls[0][0]).toBe('/api/chat')
})
