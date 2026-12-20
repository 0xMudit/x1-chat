import {it,expect,vi} from 'vitest'
import {mkdtemp,writeFile,access,rmdir} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import gpu from './acceleration.cjs'
import voice from './multilingual.cjs'
import account from './account.cjs'
import library from './model-library.cjs'
import display from './display.cjs'

it('keeps the dock visible when a scaled monitor on the left disconnects',()=>{
  const main={x:0,y:0,width:1920,height:1040},left={x:-1280,y:-90,width:1280,height:680}
  const p={x:-1200,y:-40}
  expect(display.dockPosition(p,[main,left].map(workArea=>({workArea})),main)).toEqual(p)
  expect(display.dockPosition(p,[{workArea:main}],main)).toEqual({x:1524,y:16})
})
it('picks an available Vulkan device and respects CPU preferences',()=>{
  const all=gpu.devices('Available devices:\n Vulkan0: Intel (2048 MiB, 301 MiB free)\nVulkan1: AMD Radeon (8192 MiB, 5000 MiB free)')
  expect(gpu.choose(all,'auto',1e9)).toBe('Vulkan1')
  expect(gpu.choose(all,'auto',8e9)).toBeUndefined()
  expect(gpu.choose(all,'cpu',1e9)).toBeUndefined()
  expect(gpu.choose([],'auto',1e9)).toBeUndefined()
})
it('falls back if a visible GPU fails the real inference probe',async()=>{
  const launch=vi.fn((device:string)=>({child:{},backend:device||'CPU',ready:async()=>{}}))
  const failed=vi.fn(),stop=vi.fn()
  const result=await gpu.start({launch,device:'Vulkan0',closing:()=>false,failed,stop,benchmark:async()=>{throw Error()}})
  expect(result.backend).toBe('CPU')
  expect(stop).toHaveBeenCalledOnce()
  expect(failed).toHaveBeenCalledOnce()
})
it('validates the OAuth state, host and route, and retains a rotated refresh token',()=>{
  const url=new URL('http://127.0.0.1:4421/?code=test&state=fixed')
  expect(account.callback(url,'wrong',url.host)).toBeUndefined()
  expect(account.callback(url,'fixed','example.org')).toBeUndefined()
  expect(account.callback(url,'fixed',url.host)).toBe('test')
  expect(account.credentials({refresh:'first'},{access_token:'a',refresh_token:'second'}).refresh).toBe('second')
})
it('performs a complete Notion loopback with stubbed registration and exchange',async()=>{
  const real=globalThis.fetch
  const fake=vi.fn(async (url:string,options:RequestInit)=>{
    if(url.endsWith('/register'))return Response.json({client_id:'desktop'})
    expect(url).toBe('https://mcp.notion.com/token')
    const p=options.body as URLSearchParams
    expect(p.get('code')).toBe('one')
    expect(p.get('code_verifier')).toHaveLength(43)
    return Response.json({access_token:'example',expires_in:1000})
  })
  vi.stubGlobal('fetch',fake)
  try{
    const auth=await account.authorize('Notion','','',async (link:string)=>{
      const params=new URL(link).searchParams
      const callback=new URL(params.get('redirect_uri')!)
      callback.searchParams.set('state',params.get('state')!)
      callback.searchParams.set('code','one')
      expect((await real(callback)).ok).toBe(true)
    },AbortSignal.timeout(5000))
    expect(auth).toMatchObject({token:'example',tool:'notion-search'})
  }finally{vi.unstubAllGlobals()}
})
it('protects active and starter files while removing an optional model and partial',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'x1-manager-'))
  const m=library.catalog[1]
  const file=join(dir,m.files[0].name)
  await writeFile(file,'test')
  await writeFile(file+'.partial','test')
  await expect(library.removeModel(dir,m.id,m.id)).rejects.toThrow()
  await expect(library.removeModel(dir,library.starter.id,m.id)).rejects.toThrow()
  await library.removeModel(dir,m.id,library.starter.id)
  await expect(access(file)).rejects.toThrow()
  await rmdir(dir)
})
it('routes Hindi and mixed-language commands and preserves unrelated requests',()=>{
  expect(voice.normalize('कैलकुलेटर खोलो।')).toBe('open calculator')
  expect(voice.normalize('Chrome kholo')).toBe('open chrome')
  expect(voice.normalize('गूगल पर इतिहास सर्च करो')).toBe('Search Google for इतिहास')
  expect(voice.normalize('Explain समय')).toBe('Explain समय')
  expect(voice.wave(Buffer.alloc(16000)).readUInt32LE(24)).toBe(16000)
})
