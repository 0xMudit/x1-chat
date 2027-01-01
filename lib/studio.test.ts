import {it,expect,vi} from 'vitest'
import {readFileSync} from 'node:fs'
import {advance,chartData,draftSource,passages,isJob,type Job} from './studio'
import {profileHints,personalStyle} from './memory'
import {useDesk} from './workspace'
import {seal,unseal,validateTransfer,type Transfer} from './transfer'
import {pickLocal} from './session'
import {summarizeBrief} from './brief'
import type {Library} from '@/components/ModelPicker'
import {runPC} from '../desktop/napolean-pc.cjs'

const chat:Transfer={title:'Travel',messages:[{role:'user',content:'A private example'}],notes:['I prefer lists'],prefs:{font:16,compact:false}}
it('round trips encrypted data across both clients and rejects edits and wrong passwords',async()=>{
 expect(readFileSync('website/lib/transfer.ts','utf8').replaceAll('\r','')).toBe(readFileSync('lib/transfer.ts','utf8').replaceAll('\r',''))
 const pw='only a test passphrase'
 const file=await seal(chat,pw)
 expect(await file.text()).not.toContain(chat.messages[0].content)
 expect(await unseal(file,pw)).toEqual(chat)
 const b=new Uint8Array(await file.arrayBuffer())
 b[b.length-1]^=1
 await expect(unseal(new Blob([b]),pw)).rejects.toThrow()
 await expect(unseal(file,pw+'!')).rejects.toThrow()
 await expect(seal(chat,'short')).rejects.toThrow()
},30000)
it('never accepts system prompts, oversized data or extra privileges in transfers',()=>{
 expect(()=>validateTransfer({...chat,messages:[{role:'system',content:'test'}]} as unknown as Transfer)).toThrow()
 expect(()=>validateTransfer({...chat,notes:['x'.repeat(241)]})).toThrow()
 expect(validateTransfer(Object.assign({apiKey:'private',permissions:true},chat))).toEqual(chat)
})
it('schedules once per local calendar interval and skips missed runs',()=>{
 const j:Job={id:'j',kind:'report',next:new Date(2026,4,4,10).getTime(),text:'A report',repeat:'weekly'}
 expect(isJob(j)).toBeTruthy()
 const now=new Date(2026,4,20,11).getTime()
 expect(advance(j,now)).toBe(new Date(2026,4,25,10).getTime())
 expect(advance({...j,repeat:'daily'},now)).toBe(new Date(2026,4,21,10).getTime())
 expect(advance({...j,repeat:'once'},now)).toBe(0)
 expect(isJob({...j,kind:'launch'} as unknown as Job)).toBeFalsy()
})
it('returns evidence across sources and no guesses on unrelated searches',()=>{
 const docs=[{name:'a.pdf',path:'Folder/a.pdf',pages:['intro','climate trends']},{name:'x.docx',path:'x.docx',pages:['climate goals']}]
 expect(passages(docs,'climate trends').map(x=>x.ref)).toEqual(['Folder/a.pdf · page 2','x.docx · paragraph 1'])
 expect(passages(docs,'astrophysics')).toEqual([])
 expect(chartData('a,2\nb,5\nc,-3\nbad,NaN')).toEqual([{name:'a',value:2},{name:'b',value:5}])
 expect(draftSource('Example:\n\x60\x60\x60jsx\n<div>Hello</div>\n\x60\x60\x60')).toEqual('<div>Hello</div>')
})
it('infers patterns only within memory scope and never uses raw user instructions',()=>{
 const old=useDesk.getState()
 try{
  const p={chat:'A',text:'code in python with bullets example',uses:3}
  useDesk.setState({adaptiveProfile:true,projectMemory:true,folders:{A:'tech',B:'other'},promptHistory:[p]})
  expect(personalStyle('A')).toEqual(['Use lists when useful','Include practical programming examples when relevant'])
  expect(personalStyle('temp-A')).toEqual([])
  expect(personalStyle('B')).toEqual([])
  expect(profileHints([{...p,uses:2}])).toEqual([])
  useDesk.setState({memoryOn:false})
  expect(personalStyle('A')).toEqual([])
 }finally{useDesk.setState(old)}
})
it('routes within RAM or GPU limits',()=>{
 const g=1024**3
 const info={rows:[{id:'tiny',cached:true,bytes:g,vision:true},{id:'mid',cached:true,bytes:4*g},{id:'huge',cached:false,bytes:16*g}],recommended:'mid',machine:{free:3*g}} as Library
 expect(pickLocal(info,'debug code',false)?.id).toBe('tiny')
 info.hardware={backend:'Vulkan',mode:'auto',fallback:false,devices:[{id:'0',name:'test',free:5120}]}
 expect(pickLocal(info,'debug code',false)?.id).toBe('mid')
 expect(pickLocal(info,'hello',false)?.id).toBe('tiny')
 expect(pickLocal(info,'debug',true)?.id).toBe('tiny')
})
it('cites actual abstract excerpts, discarding hallucinated references',async()=>{
 vi.stubGlobal('fetch',vi.fn(async()=>new Response(JSON.stringify({message:{content:'Data [1]\nUnverified [4]'},done:true}))))
 try{
  const text=await summarizeBrief('test','## Research brief\n\n### Scholarly sources\n\n- [Example](https://doi.org/10.1234/test)\n\n  Abstract excerpt · Real source text',new AbortController().signal)
  expect(text).toContain('[Source 1](https://doi.org/10.1234/test)')
  expect(text).not.toContain('Unverified')
 }finally{vi.unstubAllGlobals()}
})
it('offers a scoped Napolean retry on a recoverable read',async()=>{
 let fixed=false
 const invoke=vi.fn(async(q:{op:string})=>{
  if(q.op==='list')return {windows:[{title:'Pad Alpha',pid:1,handle:10}]}
  if(q.op==='inspect'&&!fixed)throw Error('Window hidden')
  if(q.op==='inspect')return {controls:[{id:1,key:'field',kind:'Edit',name:'Message',editable:true,readable:true}]}
  return {text:'recovered'}
 })
 const confirm=vi.fn(async(text:string)=>{if(text.includes('Correct the window'))fixed=true;return true})
 const result=await runPC('Read Message in Pad Alpha',{signal:new AbortController().signal,confirm,invoke,launch:vi.fn(),engine:{}})
 expect(fixed).toBe(true)
 expect(result.content).toContain('recovered')
 expect(invoke.mock.calls.filter(([q])=>q.op==='read')).toHaveLength(1)
})

it('reopens and clears the desktop library across server ports',async()=>{
 const {libraryStore}=await import('../desktop/library-store.cjs')
 const fs=await import('node:fs/promises')
 const {tmpdir}=await import('node:os')
 const {join}=await import('node:path')
 const dir=await fs.mkdtemp(join(tmpdir(),'studio-'))
 try{
  const sample=[{name:'a.txt',path:'a.txt',pages:['test data']}]
  await libraryStore(dir)(sample)
  expect(await libraryStore(dir)()).toEqual(sample)
  await expect(libraryStore(dir)([{path:'a'}])).rejects.toThrow()
  await libraryStore(dir)([])
  expect(await libraryStore(dir)()).toEqual([])
 }finally{await fs.unlink(join(dir,'knowledge-v1.json'));await fs.rmdir(dir)}
})
