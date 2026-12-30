import {it,expect,vi} from 'vitest'
import {readEvents,vault} from './api-session.cjs'
import {normalize} from './multilingual.cjs'
import {wakeResult} from './yuri.cjs'
import {mkdtemp,readFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {nextQuestions,profileResearch} from '../lib/dawn'

function response(events:unknown[]){
  const raw=events.map(value=>'data: '+(typeof value==='string'?value:JSON.stringify(value))+'\r\n\r\n').join('')
  const bytes=new TextEncoder().encode(raw)
  return new Response(new ReadableStream({start(controller){
    for(const byte of bytes)controller.enqueue(Uint8Array.of(byte))
    controller.close()
  }}))
}
const key='only-a-test-value'
const delta=(content:string)=>({choices:[{delta:{content}}]})
it('streams complete unicode events across three API formats',async()=>{
  for(const [format,events] of [
    ['chat',[delta('🌅'),delta(' hi'),'[DONE]']],
    ['responses',[{type:'response.output_text.delta',delta:'🌅 hi'},{type:'response.completed'}]],
    ['messages',[{type:'content_block_delta',delta:{text:'🌅 hi'}},{type:'message_stop'}]]
  ] as const){
    let text=''
    const answer=await readEvents(response([...events]),{key,format},(s:string)=>text+=s,new AbortController().signal)
    expect(answer.text).toBe('🌅 hi')
    expect(text).toBe(answer.text)
  }
})
it('rejects incomplete and cancelled streams and withholds reflected secrets',async()=>{
  const show=vi.fn()
  const config={key,format:'chat'}
  const signal=new AbortController().signal
  await expect(readEvents(response([delta('only-a-'),delta('test-value')]),config,show,signal)).rejects.toThrow()
  expect(show).not.toHaveBeenCalled()
  await expect(readEvents(response([delta('partial')]),config,show,signal)).resolves.toHaveProperty('error')
  await expect(readEvents(response([delta('never')]),config,show,AbortSignal.abort())).rejects.toThrow()
})
it('persists only opted-in profiles and refuses plaintext fallback',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'dawn-'))
  let available=false
  const secure=vault({getPath:()=>dir},{
    isAsyncEncryptionAvailable:async()=>available,
    encryptStringAsync:async (s:string)=>Buffer.from(s).reverse(),
    decryptStringAsync:async (b:Buffer)=>({result:b.reverse().toString()})
  })
  try{
    const item={remember:true,key}
    await expect(secure.write([item])).rejects.toThrow()
    expect(await secure.read()).toEqual([])
    available=true
    await secure.write([item,{key:'unsaved'}])
    expect((await readFile(join(dir,'api-models.enc'))).includes(key)).toBe(false)
    expect(await secure.read()).toEqual([item])
    await secure.write([])
    expect(await secure.read()).toEqual([])
  }finally{await rm(dir,{recursive:true,force:true})}
})
it('requires a confident command and a matching wake phrase',()=>{
  const heard={grammar:'commands',confidence:.95,text:'Hello Dawn open calculator'}
  expect(wakeResult(heard,'hello dawn')).toMatchObject({awake:true,command:'open calculator'})
  expect(wakeResult(heard).awake).toBeFalsy()
  expect(wakeResult({...heard,confidence:.2},'hello dawn')).toEqual({})
  expect(normalize('काम जारी रखो')).toBe('resume task')
  expect(normalize('neeche scroll karo')).toBe('scroll down')
})
it('labels incomplete research and suggests contextual next steps',()=>{
  const brief=profileResearch([{title:'Papers',body:'[Study](https://doi.org/10.1000/example)'},{title:'News',body:''}])
  expect(brief).toContain('Partial results')
  expect(brief).toContain('https://doi.org/')
  expect(brief).not.toContain('### News')
  expect(nextQuestions(brief)[0]).toContain('sources')
  expect(nextQuestions('Document [D1] has a note')[0]).toContain('documents')
  expect(nextQuestions('⚠ Cannot complete this request.')).toEqual([])
})
