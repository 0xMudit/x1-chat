import {expect, it, vi} from 'vitest'
import providers from './providers.cjs'
import {suggestedProvider} from './api-endpoints.cjs'
import presets from './api-providers.json'

const key='gsk_dummy_for_unit_tests'
const sample={provider:'Compatible',key,model:'text/test-1',url:'https://chat.example/v1'}
const messages=[{role:'system',content:'Be concise'},{role:'user',content:'Hello'}]

it('only suggests recognizable providers and locks presets to their own hosts',()=>{
  expect(suggestedProvider(key)).toBe('Groq')
  expect(suggestedProvider('sk-or-v1-example')).toBe('OpenRouter')
  expect(suggestedProvider('sk-ambiguous')).toBe('')
  for(const preset of presets){
    const c=providers.configure({...sample,provider:preset.id})
    expect(c.url).toBe(preset.url)
    expect(new URL(c.listUrl).origin).toBe(new URL(c.url).origin)
    expect(c.listUrl).toMatch(/\/models$/)
  }
})

it('resolves custom bases, preserves nonstandard endpoints and rejects credentials in URLs',()=>{
  for(const url of ['https://chat.example','https://chat.example/v1/','https://chat.example/v1/chat/completions']){
    expect(providers.configure({...sample,url}).url).toBe(sample.url+'/chat/completions')
  }
  expect(providers.configure({...sample,url:sample.url+'/special'}).listUrl).toBe('')
  for(const url of ['https://user@host.example/v1','https://host.example/?key=x','http://host.example','https://'+key.toUpperCase()+'.example/']){
    expect(()=>providers.configure({...sample,url})).toThrow()
  }
})

it.each(['chat','messages','responses'])('exchanges %s with the selected custom server only',async format=>{
  const auth=format==='messages'?'x-api-key':format==='responses'?'api-key':'bearer'
  const config=providers.configure({...sample,format,auth})
  const result=await providers.complete(config,messages,undefined,async(url:unknown,opts:RequestInit={})=>{
    expect(url).toBe(sample.url+'/'+(format==='chat'?'chat/completions':format))
    expect(opts.redirect).toBe('error')
    expect(opts.body).not.toContain(key)
    expect(new Headers(opts.headers).get(auth==='bearer'?'authorization':auth)).toBe(auth==='bearer'?'Bearer '+key:key)
    const body=JSON.parse(String(opts.body))
    if(format==='responses'){
      expect(body).toEqual({model:sample.model,input:messages,store:false})
      return Response.json({output:[{type:'message',content:[{type:'output_text',text:'Done'}]}]})
    }
    if(format==='messages'){
      expect(body.system).toBe('Be concise')
      expect(body.messages).toEqual(messages.slice(1))
      return Response.json({content:[{type:'text',text:'Done'}]})
    }
    expect(body.messages).toEqual(messages)
    return Response.json({choices:[{message:{content:'Done'}}]})
  })
  expect(result).toEqual({text:'Done'})
})

it('requires approval for discovery, limits selection to the approved list and forgets removed credentials',async()=>{
  const dialog={showMessageBox:vi.fn().mockResolvedValueOnce({response:0}).mockResolvedValue({response:1})}
  const handlers:Record<string,(input:unknown)=>Promise<any>>={}
  const request=vi.fn(async (_url:unknown,_options?:RequestInit)=>Response.json({data:[
    {id:'text-10'},{id:'text-2'},'text-2','whisper-1',key,{id:'inactive',active:false},{id:'<script>'}
  ]}))
  providers.attach((name:string,fn:typeof handlers[string])=>{handlers[name]=fn},
    {once:vi.fn(),isFocused:()=>true,isDestroyed:()=>false},dialog,request)
  const run=handlers['api-models']
  const input={op:'discover',key,provider:'Groq'}
  expect(await run(input)).toHaveProperty('error')
  expect(request).not.toHaveBeenCalled()
  const first=await run(input)
  expect(request).toHaveBeenCalledWith('https://api.groq.com/openai/v1/models',expect.objectContaining({method:'GET',redirect:'error'}))
  expect(first.models).toEqual(['text-2','text-10'])
  expect(JSON.stringify([first,dialog.showMessageBox.mock.calls])).not.toContain(key)
  await run({op:'discard',id:first.id})
  expect(await run({op:'select',id:first.id,model:'text-2'})).toHaveProperty('error')
  const {id}=await run(input)
  expect(await run({op:'select',id,model:'other'})).toHaveProperty('error')
  expect(await run({op:'list'})).toEqual({items:[]})
  expect(await run({op:'select',id,model:'text-2'})).toEqual({items:[{id,provider:'Groq',model:'text-2',host:'api.groq.com'}]})
  expect(await run({op:'remove',id})).toEqual({items:[]})
  expect(await handlers['api-chat']({id,request:'1',messages})).toHaveProperty('error')
  expect(request).toHaveBeenCalledTimes(2)
})

it('does not relay credentials from error pages or echoed messages into chat',async()=>{
  const c=providers.configure(sample)
  const fail=await providers.discover(c,undefined,async()=>new Response(key,{status:401}))
  expect(fail).toHaveProperty('error',expect.stringMatching(/Check the API key/))
  const echo=await providers.complete(c,messages,undefined,async()=>Response.json({choices:[{message:{content:key}}]}))
  expect(echo).toHaveProperty('error')
  expect(JSON.stringify([fail,echo])).not.toContain(key)
})
