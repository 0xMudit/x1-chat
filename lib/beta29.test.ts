// @vitest-environment jsdom
import {it,expect,beforeEach} from 'vitest'
import {zipSync,strToU8,unzipSync,strFromU8} from 'fflate'
import {defaults,useDesk} from './workspace'
import {memoryContext,remember,recall} from './memory'
import {workbook,tableRows,xlsx} from './office'
import {buildContextWindow,messageTokens} from './context'
import {addRequest,correction} from './yuri-review'
import type {Message} from '@/types'

beforeEach(()=>{useDesk.setState({...defaults,projectMemory:true,folders:{a:'Study',b:'Travel',c:'Study'}})})
it('keeps independent preferences and excludes hidden chats',async()=>{
 await remember('a','Call me Ava')
 await remember('b','Call me Kim')
 expect(memoryContext('c','hello',800)).toContain('Ava')
 expect(recall('b','What is my name?')).toContain('Kim')
 expect(recall('temp-x','What is my name?')).toBeUndefined()
 expect(memoryContext('new','hello',800)).toBe('')
 useDesk.setState({shelves:{a:'bin'}})
 expect(memoryContext('c','hello',800)).toBe('')
 useDesk.setState({shelves:{}})
 expect(memoryContext('c','hello',800)).toContain('Ava')
})
it('uses a relevant earlier question only with local consent and scope',()=>{
 useDesk.setState({promptHistory:[{chat:'a',text:'Describe alpine mountain formation',uses:1}]})
 const ctx=(chat:string)=>memoryContext(chat,'Explain alpine mountain ecology',800)
 expect(ctx('c')).toBe('')
 useDesk.setState({recallPrompts:true})
 expect(ctx('c')).toContain('formation')
 expect(ctx('b')).toBe('')
 expect(ctx('temp-test')).toBe('')
 useDesk.setState({memoryOn:false})
 expect(ctx('c')).toBe('')
})
it('keeps latest turn, system and budget during recap',()=>{
 const all=Array.from({length:25},(_,i):Message=>({role:i%2?'assistant':'user',content:'Question '+i+' '+'abc '.repeat(105)}))
 const opts={ctx:1450,reserve:400,system:'Be concise'}
 const list=buildContextWindow(all,{...opts,recap:true})
 expect(list[0].content).toBe(opts.system)
 expect(list[1].content).toContain('Earlier conversation')
 expect(list.at(-1)).toBe(all.at(-1))
 expect(list.reduce((sum,m)=>sum+messageTokens(m),0)).toBeLessThanOrEqual(1050)
 expect(buildContextWindow(all,opts)[1].content).not.toContain('Earlier conversation')
})
it('exports numeric cells while keeping formula-like strings literal',()=>{
 const rows=tableRows('Report\n| Item | Qty |\n| --- | --- |\n| =SUM(A1) | 14 |\n| A&B | 07 |')
 const bytes=workbook(rows)
 expect(xlsx(bytes)).toEqual(rows)
 expect(strFromU8(unzipSync(bytes)['xl/worksheets/sheet1.xml'])).not.toContain('<f>')
})
it('lists and reads numbered worksheets',()=>{
 const file=zipSync({'xl/worksheets/sheet1.xml':strToU8('<sheetData/>'),'xl/worksheets/sheet3.xml':strToU8('<sheetData><row><c r="A1"><v>21</v></c></row></sheetData>')})
 const sheets:number[]=[]
 expect(xlsx(file,3,sheets)).toEqual([['21']])
 expect(sheets).toEqual([1,3])
})
it('keeps corrections as drafts without guessing ambiguous targets',()=>{
 expect(correction('Plan for today','No, I meant tomorrow')).toBe('Plan for tomorrow')
 expect(correction('Today and Friday','Actually Monday')).toBe('Monday')
 expect(correction('Call Jordan','stop')).toBeUndefined()
 expect(correction('','mera matlab hello')).toBe('hello')
})
it('caps the local queue at six and excludes duplicates',()=>{
 const pending=Array.from({length:8},(_,i)=>'request '+i).reduce(addRequest,[] as string[])
 expect(pending).toHaveLength(6)
 expect(addRequest(['One'],' One ')).toEqual(['One'])
})

it('reorders copied blocks without rewriting the source chat',async()=>{
 const {reorder}=await import('../components/SideDraft')
 const rows=['one','two','three']
 expect(reorder(rows,2,0)).toEqual(['three','one','two'])
 expect(reorder(rows,-1,1)).toBe(rows)
 expect(rows).toEqual(['one','two','three'])
})
