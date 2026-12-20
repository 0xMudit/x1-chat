import { it,expect,vi } from 'vitest'
import { mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import mcp from './mcp-client.cjs'
import tools from './connections.cjs'

it('uses product search only and preserves existing browser commands',()=>{
  expect(tools.parse('open amazon and buy me a jacket')).toMatchObject({url:'https://www.amazon.com/s?k=jacket',shop:true})
  expect(tools.parse('open brave and search amazon')).toBeUndefined()
  expect(tools.parse('Hey Yuri, search Google Drive for budget')).toMatchObject({service:'Google',text:'budget'})
  expect(tools.parse('Use Chrome MCP to https://example.org')).toMatchObject({service:'Chrome',text:'https://example.org'})
  expect(tools.parse('Send to Discord: Hello')).toMatchObject({service:'Discord',text:'Hello'})
})
it('uses approved endpoints and rejects unsafe connection formats',()=>{
  expect(()=>mcp.endpoint('http://outside.test/mcp')).toThrow()
  expect(()=>mcp.endpoint('https://user:pw@example.org')).toThrow()
  expect(()=>tools.validate({kind:'direct',service:'Discord',token:'https://example.org'})).toThrow()
  expect(mcp.endpoint('http://127.0.0.1:9999/mcp')).toBe('http://127.0.0.1:9999/mcp')
})
it('initializes, discovers and calls an HTTP tool with session and SSE support',async()=>{
  const c={url:'https://example.org/mcp',tool:'search',token:'demo'}
  const events:string[]=[]
  const request=async(_url:unknown,options:RequestInit={})=>{
    const headers=new Headers(options.headers)
    expect(headers.get('authorization')).toBe('Bearer demo')
    if(options.method==='DELETE'){events.push('end');return new Response(null,{status:204})}
    const body=JSON.parse(String(options.body))
    events.push(body.method)
    if(body.method==='initialize')return Response.json({jsonrpc:'2.0',id:1,result:{protocolVersion:'2025-06-18'}},{headers:{'Mcp-Session-Id':'test'}})
    expect(headers.get('Mcp-Session-Id')).toBe('test')
    if(body.method==='notifications/initialized')return new Response(null,{status:202})
    if(body.method==='tools/list')return Response.json({jsonrpc:'2.0',id:body.id,result:{tools:[{name:'search',inputSchema:{properties:{query:{type:'string'}}}}]}})
    expect(body.params).toEqual({name:'search',arguments:{query:'notes'}})
    const event={jsonrpc:'2.0',id:body.id,result:{content:[{type:'text',text:'Found'}]}}
    return new Response('data: '+JSON.stringify(event)+'\n\n',{headers:{'Content-Type':'text/event-stream'}})
  }
  expect(await mcp.runMcp(c,null,undefined,request)).toEqual([{name:'search',fields:['query'],required:[]}])
  expect(await mcp.runMcp(c,{query:'notes'},undefined,request)).toBe('Found')
  expect(events.filter(x=>x==='end')).toHaveLength(2)
})
it('cancels an external post before any request and never returns a credential to the renderer',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'x1-connect-'))
  const request=vi.fn()
  vi.stubGlobal('fetch',request)
  try{
    const handlers:Record<string,(arg:unknown)=>Promise<unknown>>={}
    const config={service:'Discord',kind:'direct',token:'https://discord.com/api/webhooks/123456789012345678/demo-example-only-xyz'}
    tools.attach({win:{once:vi.fn(),show:vi.fn(),focus:vi.fn(),isFocused:()=>true,isMinimized:()=>false,isDestroyed:()=>false},
      app:{getPath:()=>dir},register:(key:string,fn:typeof handlers[string])=>{handlers[key]=fn},
      safeStorage:{isEncryptionAvailable:()=>true,encryptString:(s:string)=>Buffer.from(s),decryptString:(b:Buffer)=>b.toString()},
      session:{generation:()=>1,background:()=>false},dialog:{showMessageBox:async()=>({response:0})}})
    const saved=await handlers.connections({...config,op:'save'})
    expect(saved).toMatchObject({items:[{service:'Discord'}]})
    expect(JSON.stringify(saved)).not.toContain(config.token)
    expect(await handlers['tool-request']('Send to Discord: Hello')).toMatchObject({reply:expect.stringContaining('Cancelled')})
    expect(request).not.toHaveBeenCalled()
    expect(await handlers.connections({service:'Discord',op:'remove'})).toEqual({items:[]})
  } finally {vi.unstubAllGlobals();await rm(dir,{recursive:true,force:true})}
})
it('sends only intended fields to the configured service and disables mentions',async()=>{
  for(const service of ['Brave','Google','Notion','Discord']){
    const req=vi.fn(async()=>Response.json({id:'receipt'}))
    await tools.direct({service,token:'demo'},'Hello',undefined,req)
    const calls=req.mock.calls as unknown as [string,RequestInit][]
    expect(calls[0][1].redirect).toBe('error')
    if(service==='Discord')expect(JSON.parse(String(calls[0][1].body))).toEqual({content:'Hello',allowed_mentions:{parse:[]}})
  }
})
