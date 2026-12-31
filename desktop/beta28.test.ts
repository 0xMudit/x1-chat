import {it,expect} from 'vitest'
import {createHash} from 'node:crypto'
import {mkdtemp,rm,readFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import releases from './release.cjs'
import library from './model-library.cjs'
import engine from './engine.cjs'
import {plan,wakeResult} from './yuri.cjs'
import {archive,restoredMetadata} from '../lib/backup'
import {defaults} from '../lib/workspace'
import type {Chat} from '../types'

it('switches release channels without downgrading or mistaking a prerelease for a stable release',()=>{
 const entry=(v:string,pre=v.includes('-'))=>({tag_name:'v'+v,prerelease:pre,draft:false,assets:[{name:releases.manifestName,state:'uploaded'}]})
 const list=[entry('2.0.2'),entry('2.0.3-beta.1'),entry('2.0.4',true)]
 expect(releases.latest(list,'2.0.2-beta.28','stable')).toBe('2.0.2')
 expect(releases.latest(list.slice(0,2),'2.0.2','beta')).toBe('2.0.3-beta.1')
 expect(releases.latest(list,'2.0.3-beta.1','stable')).toBeUndefined()
})
it('limits automatic recovery and resets after a healthy minute',()=>{
 let t=0
 const allow=engine.recoveryBudget(()=>t)
 expect([allow(),allow(),allow()]).toEqual([true,true,false])
 t=60000
 expect(allow()).toBe(true)
})
it('recognizes stop variants and rejects low confidence wake results',()=>{
 for(const text of ['stop task','cancel task']){
  expect(plan(text).kind).toBe('stop')
  expect(wakeResult({text,grammar:'commands',confidence:.95}).stop).toBe(true)
  expect(wakeResult({text,grammar:'commands',confidence:.3}).stop).toBeFalsy()
 }
})
it('resumes a short transfer at its saved offset and checks every byte',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'x1-retry-'))
 const files=[{name:'test.gguf',bytes:6,sha256:createHash('sha256').update('abcdef').digest('hex')}]
 const calls:string[]=[]
 const request=async(_:string,opts:{headers:{Range:string}})=>{
  calls.push(opts.headers.Range||'initial')
  if(calls.length===1)return new Response('abc')
  if(calls.length===2)return new Response('',{status:503})
  return new Response('def',{status:206,headers:{'content-range':'bytes 3-5/6'}})
 }
 try{
  await library.download(dir,{files},{request,wait:async()=>{}})
  expect(calls).toEqual(['initial','bytes=3-','bytes=3-'])
  expect(await readFile(join(dir,'test.gguf'),'utf8')).toBe('abcdef')
 }finally{await rm(dir,{recursive:true,force:true})}
})
it('keeps private chats and optional instructions out of ordinary exports, restoring branches to new IDs',()=>{
 const chats=['a','b','temp-private'].map(id=>({id,title:id,createdAt:1,pinned:false,messages:[]})) as Chat[]
 const desk={...defaults,folders:{a:'Work'},parents:{b:'a'},notes:{'p:Work':'Be concise'}}
 const backup=archive(chats,desk,false)
 expect(backup.chats).toHaveLength(2)
 expect(backup.instructions).toEqual([])
 const notes=archive(chats,desk,true).instructions
 expect(restoredMetadata(['one','two'],defaults,backup.branches,notes)).toEqual({parents:{two:'one'},notes:desk.notes})
 expect(restoredMetadata(['one','two'],{...defaults,categories:['Work']},[1,0],notes)).toEqual({parents:{},notes:{}})
})
