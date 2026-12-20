import { describe, it, expect, vi } from 'vitest'
import { mkdtemp, rm, writeFile, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createHash } from 'node:crypto'
import library from './model-library.cjs'
import care from './care.cjs'
const GB=1024**3

describe('local model library',()=>{
  it('matches the existing Windows starter hashes',()=>{
    expect(library.starter.files.map((f:{name:string;sha256:string})=>[f.name,f.sha256])).toEqual(care.models)
  })
  it('checks both RAM pressure and storage without counting GPU memory',()=>{
    const machine=(total:number,free:number,cores=8,disk=60)=>library.evaluate({total:total*GB,free:free*GB,cores,disk:disk*GB})
    expect(machine(4,2).recommended).toBe('Qwen3.5-0.8B')
    expect(machine(8,5).recommended).toBe('Qwen3.5-2B')
    expect(machine(16,9).recommended).toBe('Qwen3.5-4B')
    expect(machine(32,20,16).recommended).toBe('Qwen3.5-9B')
    expect(machine(32,2,16).recommended).toBe('Qwen3.5-0.8B')
    expect(machine(32,20,16,1).recommended).toBe('Qwen3.5-0.8B')
    expect(machine(32,20,2).recommended).toBe('Qwen3.5-0.8B')
    const resumed=library.evaluate({total:32*GB,free:20*GB,cores:16,disk:3*GB},[],undefined,{'Qwen3.5-9B':5*GB})
    expect(resumed.recommended).toBe('Qwen3.5-9B')
  })
  it('resumes a partial file, checks its digest, and reuses it offline',async()=>{
    const dir=await mkdtemp(join(tmpdir(),'x1-model-'))
    try {
      const content='GGUF-example'
      const spec={name:'test.gguf',bytes:content.length,sha256:createHash('sha256').update(content).digest('hex')}
      const model={files:[spec],repo:'example/repo',revision:'fixed'}
      await writeFile(join(dir,'test.gguf.partial'),'GGUF')
      const request=vi.fn(async(_url:unknown,opts:RequestInit={})=>{
        expect(opts.headers).toEqual({Range:'bytes=4-'})
        return new Response(content.slice(4),{status:206,headers:{'Content-Range':'bytes 4-11/12'}})
      })
      const progress=vi.fn()
      await library.download(dir,model,{request,progress})
      expect(progress).toHaveBeenCalledWith(content.length,content.length,'Verifying')
      expect(await readFile(join(dir,spec.name),'utf8')).toBe(content)
      await library.download(dir,model,{request})
      expect(request).toHaveBeenCalledTimes(1)
      spec.name='complete.gguf'
      await writeFile(join(dir,spec.name+'.partial'),content)
      await library.download(dir,model,{request})
      expect(request).toHaveBeenCalledTimes(1)
      expect(await readFile(join(dir,spec.name),'utf8')).toBe(content)
      spec.name='bad.gguf'
      await expect(library.download(dir,model,{request:async()=>new Response(content.toUpperCase())})).rejects.toThrow('verification')
      expect(await library.available(dir,model)).toBe(false)
    } finally { await rm(dir,{recursive:true,force:true}) }
  })
})
