import {it,expect} from 'vitest'
import {mkdtemp,writeFile,readFile,readdir} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
const {project}=require('./project.cjs')
const {workspace,checkAccess}=require('./yuri-tasks.cjs')
const {importModel,discover}=require('./import-model.cjs')
const {flags}=require('./care.cjs')

it('restricts access before executing even the first action',async()=>{
 const apps=[{handle:1,title:'Test',readOnly:true}]
 const ops:string[]=[]
 const w=workspace({apps,progress:()=>{},invoke:(q:{op:string})=>{ops.push(q.op);return {controls:[]}}})
 const result=await w.run('click submit')
 expect(result.error).toMatch(/read-only/)
 expect(ops).toEqual([])
 for(const op of ['click','write','paste','move','focus'])expect(()=>checkAccess([{app:1,op}],apps)).toThrow()
 expect(()=>checkAccess([{app:1,op:'read'}],apps)).not.toThrow()
})
it('restores only uncompleted steps and asks again before acting',async()=>{
 const opts={apps:[{title:'Fixture',handle:1}],progress:()=>{},invoke:async()=>{throw Error('No window')}}
 const w=workspace(opts)
 const result=await w.run('focus app one')
 expect(result.resumable).toBe(true)
 const step=w.exportRemaining()
 expect(step.steps).toHaveLength(1)
 expect(JSON.stringify(step)).not.toContain('handle')
 const ops:string[]=[]
 const next=workspace({...opts,confirm:async()=>false,invoke:()=>ops.push('called')})
 next.restoreRemaining(step)
 expect((await next.run('resume task')).error).toBeTruthy()
 expect(ops).toEqual([])
 expect(()=>next.restoreRemaining({...step,count:2})).toThrow()
})
it('caches index data and refreshes changed files after reselecting a project',async()=>{
 const root=await mkdtemp(join(tmpdir(),'x1-idx-')),cache=await mkdtemp(join(tmpdir(),'x1-cache-'))
 const vault={isEncryptionAvailable:()=>true,encryptString:(s:string)=>Buffer.from(s).reverse(),decryptString:(s:Buffer)=>s.reverse().toString()}
 const file=join(root,'a.txt')
 await writeFile(file,'Bluebell')
 const a=await project(root,cache,vault)
 expect((await a.build()).saved).toBe(true)
 expect((await readFile(join(cache,(await readdir(cache))[0]))).includes('Bluebell')).toBe(false)
 await writeFile(file,'Magnolia')
 const b=await project(root,cache,vault)
 expect(await b.restore()).toBe(true)
 expect(await b.query('Bluebell')).toEqual([])
 expect(await b.query('Magnolia')).toHaveLength(1)
 await b.forget()
 expect(await readdir(cache)).toEqual([])
})
it('rejects malformed GGUF files, copies a fixture once and discovers it on restart',async()=>{
 const root=await mkdtemp(join(tmpdir(),'x1-gguf-')),file=join(root,'test.gguf')
 const buf=Buffer.alloc(1048576)
 await writeFile(file,buf)
 await expect(importModel(root,file,[])).rejects.toThrow(/header/)
 buf.write('GGUF');buf.writeUInt32LE(3,4);buf.writeBigUInt64LE(BigInt(1),8);buf.writeBigUInt64LE(BigInt(2),16)
 await writeFile(file,buf)
 const catalog:unknown[]=[],after:unknown[]=[]
 await importModel(root,file,catalog)
 await importModel(root,file,catalog)
 expect(catalog).toHaveLength(1)
 await discover(root,after)
 expect(after).toEqual(catalog)
})
it('sets a bounded automatic idle timer',()=>{
 expect(flags({idle:1})).toEqual(['--sleep-idle-seconds',expect.stringMatching(/^(120|600)$/)])
})
