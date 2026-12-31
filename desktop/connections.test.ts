import { it,expect,vi } from 'vitest'
import { mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import mcp from './mcp-client.cjs'
import tools from './connections.cjs'
import presets from './plugins.json'

it('recovers discovery after a transient failure but never replays an action',async()=>{
  const methods:string[]=[]
  const request=async (_:unknown,options:RequestInit={})=>{
    const {method,id}=JSON.parse(String(options.body))
    methods.push(method)
    if(methods.length===1||method==='tools/call')return new Response(null,{status:503})
    if(method==='notifications/initialized')return new Response(null,{status:202})
    return Response.json({jsonrpc:'2.0',id,result:{protocolVersion:'2025-06-18'}})
  }
  await expect(mcp.runMcp(presets[0],{query:'DNS'},undefined,request)).rejects.toThrow('HTTP 503')
  expect(methods).toEqual(['initialize','initialize','notifications/initialized','tools/call'])
})

it('shows titles, source URLs and excerpts from documentation searches',async()=>{
  for(const service of ['Learn','Cloudflare']){
    const p=presets.find(row=>row.service===service)!
    const text=service==='Learn'
      ? JSON.stringify({results:[{title:'DNS',contentUrl:'https://example.org/',content:'Records'}]})
      : '<result><url>https://example.org/</url><title>DNS</title><text>Records</text></result>'
    const request=async (_:unknown,options:RequestInit={})=>{
      const {method,id}=JSON.parse(String(options.body))
      if(method==='notifications/initialized')return new Response(null,{status:202})
      const result=method==='initialize'?{protocolVersion:'2025-06-18'}:{content:[{type:'text',text}]}
      return Response.json({jsonrpc:'2.0',id,result})
    }
    expect(await mcp.runMcp(p,{query:'DNS'},undefined,request)).toBe('DNS\nhttps://example.org/\nRecords')
  }
})

it('discovers presets, checks required fields, and gates @mentions by approval and saved enablement',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'x1-plugin-'))
  const calls:unknown[]=[]
  const request=vi.fn(async (_:string,options:RequestInit)=>{
    const {method,id,params}=JSON.parse(String(options.body))
    if(method==='notifications/initialized')return new Response(null,{status:202})
    if(method==='tools/call')calls.push(params)
    const result:unknown=method==='initialize'?{protocolVersion:'2025-06-18'}:
      method==='tools/list'?{tools:[
        {name:'notion-search',inputSchema:{properties:{query:{type:'string'}}}},
        {name:'microsoft_docs_search',inputSchema:{properties:{query:{type:'string'}}}},
        {name:'ask',inputSchema:{properties:{question:{type:'string'},repo:{type:'string'},constructor:{type:'string'}},required:['repo','question']}}
      ]}:{content:[{type:'text',text:'example result'}]}
    return Response.json({jsonrpc:'2.0',id,result})
  })
  vi.stubGlobal('fetch',request)
  try{
    const handlers:Record<string,(arg:unknown)=>Promise<unknown>>={}
    const review=vi.fn(async()=>({response:1}))
    tools.attach({win:{once:vi.fn(),show:vi.fn(),focus:vi.fn(),isFocused:()=>true,isMinimized:()=>false,isDestroyed:()=>false},
      app:{getPath:()=>dir},register:(key:string,fn:typeof handlers[string])=>{handlers[key]=fn},
      safeStorage:{isAsyncEncryptionAvailable:async()=>true,encryptStringAsync:async(s:string)=>Buffer.from(s),decryptStringAsync:async(b:Buffer)=>({result:b.toString()})},
      session:{generation:()=>1,background:()=>false},dialog:{showMessageBox:review}})
    const connect=handlers.connections, ask=handlers['tool-request']
    expect(await connect({op:'preset',service:'Learn',url:'https://example.org/'})).toMatchObject({items:[{service:'Learn',enabled:true}]})
    expect(request.mock.calls[0][0]).toBe(presets[0].url)
    expect(await ask('search @learn for Windows')).toMatchObject({content:expect.stringContaining('example result')})
    expect(calls).toEqual([{name:'microsoft_docs_search',arguments:{query:'search for Windows'}}])
    await connect({op:'toggle',service:'Learn',enabled:false})
    request.mockClear()
    expect(await ask('@Learn hello')).toMatchObject({reply:expect.stringContaining('Enable')})
    expect(await ask('@Learn and @Wiki hello')).toMatchObject({reply:expect.stringContaining('one plugin')})
    expect(await ask('me@learn.com')).toBeUndefined()
    expect(request).not.toHaveBeenCalled()
    const custom={service:'MyWiki',kind:'mcp',url:'https://test.example/mcp',token:'example-secret',field:'question',tool:'ask'}
    expect(await connect({...custom,op:'discover'})).toMatchObject({tools:[{},{}, {fields:['question','repo']}]})
    expect(await connect({...custom,op:'save'})).toHaveProperty('error')
    const saved=await connect({...custom,op:'save',fixed:{repo:'owner/project'}})
    expect(JSON.stringify(saved)).not.toContain(custom.token)
    review.mockResolvedValueOnce({response:0})
    await ask('@MyWiki test')
    expect(calls).toHaveLength(1)
    await ask('@MyWiki test')
    expect(calls[1]).toEqual({name:'ask',arguments:{repo:'owner/project',question:'test'}})
    expect(JSON.stringify(review.mock.calls)).toContain('owner/project')
    const notion={op:'save',service:'Notion',kind:'mcp',url:'https://mcp.notion.com/mcp',tool:'notion-search',field:'query',token:'sample'}
    const chat=(text:string)=>ask({text,source:'saved-chat'})
    await connect(notion)
    review.mockClear()
    await chat('/notion run once')
    review.mockResolvedValueOnce({response:2})
    await chat('/notion remember')
    expect(review).toHaveBeenCalledTimes(2)
    expect(JSON.stringify(review.mock.calls)).toContain('Always allow')
    expect(await connect({op:'list'})).toMatchObject({items:expect.arrayContaining([expect.objectContaining({service:'Notion',autoRead:true})])})
    review.mockClear()
    expect(await chat('@notion: design')).toHaveProperty('content')
    expect(review).not.toHaveBeenCalled()
    await ask('@Notion voice or temporary')
    await chat('Look up @Notion some text')
    await chat('search Notion for sprint')
    expect(review).toHaveBeenCalledTimes(3)
    await connect({op:'revoke', service:'Notion'})
    review.mockResolvedValueOnce({response:2})
    await chat('@Notion allow again')
    expect(review).toHaveBeenCalledTimes(4)
    await connect({op:'toggle',service:'Notion',enabled:false})
    await connect({op:'toggle',service:'Notion',enabled:true})
    review.mockResolvedValueOnce({response:2})
    await chat('/notion after disabling')
    expect(review).toHaveBeenCalledTimes(5)
    await connect({...notion,url:'https://other.example/mcp',approvedRead:true})
    review.mockClear()
    review.mockResolvedValueOnce({response:2})
    expect(await chat('@Notion untrusted')).toMatchObject({reply:expect.stringContaining('Cancelled')})
    expect(JSON.stringify(review.mock.calls)).not.toContain('Always allow')
    await connect({service:'Discord',op:'save',kind:'direct',token:'https://discord.com/api/webhooks/1234567890123/abcdefghijklmnop'})
    review.mockClear()
    review.mockResolvedValue({response:0})
    await chat('@Discord first')
    await chat('@Discord second')
    expect(review).toHaveBeenCalledTimes(2)
    expect(JSON.stringify(review.mock.calls)).not.toContain('Always allow')
  } finally {vi.unstubAllGlobals();await rm(dir,{recursive:true,force:true})}
})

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
      safeStorage:{isAsyncEncryptionAvailable:async()=>true,encryptStringAsync:async(s:string)=>Buffer.from(s),decryptStringAsync:async(b:Buffer)=>({result:b.toString()})},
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
