import {it,expect} from 'vitest'
import {unzipSync,strFromU8} from 'fflate'
import {addTab,enqueue,removeQueued,useOutbox,pickLocal} from './session'
import {docx,deck,columnStats,csv} from './office'
import {googleDraft} from './calendar'
import {evidence} from './documents'
import type {Library} from '@/components/ModelPicker'

it('isolates temporary chats and limits tabs to eight',()=>{
 expect(addTab(['a'],'temp-5')).toEqual(['a'])
 expect(addTab(['a'],'a')).toEqual(['a'])
 expect(addTab('abcdefgh'.split(''),'i')).toEqual('bcdefghi'.split(''))
})
it('queues at most five plain local messages per saved thread',()=>{
 for(const t of ['@Notion find','/cmd open','x @Google'])expect(enqueue('test',t)).toBe(false)
 expect(enqueue('temp-1','hello')).toBe(false)
 for(let i=0;i<5;i++)expect(enqueue('test',String(i))).toBe(true)
 expect(enqueue('test','extra')).toBe(false)
 removeQueued('test',1)
 expect(useOutbox.getState().test).toEqual(['0','2','3','4'])
 removeQueued('test')
 expect(useOutbox.getState().test).toBeUndefined()
})
it('routes to compatible installed models only',()=>{
 const library={recommended:'mid',rows:[
   {id:'tiny',bytes:5,cached:true,ram:4},{id:'mid',bytes:9,cached:true,ram:8},
   {id:'vision',vision:true,cached:true,bytes:8},{id:'missing',cached:false,bytes:1},
   {id:'unsupported',cached:true,bytes:2,reason:'insufficient RAM'}
 ]} as unknown as Library
 expect(pickLocal(library,'Hello',false)?.id).toBe('tiny')
 expect(pickLocal(library,'debug code',false)?.id).toBe('mid')
 expect(pickLocal(library,'debug code',true)?.id).toBe('vision')
})
it('does not treat formula strings as numbers',()=>{
 const rows=csv('Name,Count\r\n"N, A",4\r\n"B""D",6\r\nOther,=1+3\r\n')
 expect(rows[1][0]).toBe('N, A')
 expect(rows[2][0]).toBe('B"D')
 expect(columnStats(rows,1)).toMatchObject({total:10,mean:5,skipped:1})
 expect(()=>csv('"x')).toThrow()
})
it('escapes user text in DOCX and generates one slide per section',async()=>{
 const doc=unzipSync(docx('Report\n<one> & two'))
 expect(strFromU8(doc['word/document.xml'])).toContain('&lt;one&gt; &amp; two')
 const slides=unzipSync(new Uint8Array(await deck('First\nOne\n---\nSecond\nTwo')))
 expect(Object.keys(slides).filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n))).toHaveLength(2)
 expect(strFromU8(slides['ppt/slides/slide2.xml'])).toContain('Second')
})
it('keeps recipient and body fields separate in Google links',()=>{
 const url=new URL(googleDraft('Test & send','A&cc=other','one@example.com'))
 expect(url.host).toBe('mail.google.com')
 expect(url.searchParams.has('cc')).toBe(false)
 expect(googleDraft('Test','','x')).toBe('')
 expect(new URL(googleDraft('Meet','','',0)).searchParams.get('dates')).toBe('19700101T000000Z/19700101T003000Z')
})
it('includes the requested PDF page and a second relevant page',()=>{
 const result=evidence({name:'test',pages:['energy '.repeat(300),'other','energy']},'energy page 3',1700)
 expect(result).toMatch(/^\[p\. 3\]/)
 expect(result).toContain('[p. 1]')
})
