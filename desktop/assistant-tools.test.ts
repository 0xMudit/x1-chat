import {it,expect} from 'vitest'
import {mkdtemp,readFile,realpath,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import terminal from './terminal.cjs'
import providers from './providers.cjs'
import {builtins,resolveSkill,validSkill} from '../lib/skills'
import {withServerId,apiInput,markPair,activeApi,selectApi,canRetryApi} from '../lib/api-models'

it('provides 100 unique, usable skills and accepts custom instructions',()=>{
  expect(new Set(builtins.map(s=>s.id)).size).toBe(100)
  expect(new Set(builtins.map(s=>s.group)).size).toBe(10)
  for(const skill of builtins){
    expect(resolveSkill('/'+skill.id+' some task',[])).toEqual({skill,question:'some task'})
    expect(skill.instruction.length).toBeGreaterThan(48)
  }
  const s={id:'my-task',name:'Custom',group:'Mine',instruction:'Reply with a numbered list.'}
  expect(validSkill(s)).toBe(true)
  expect(validSkill({...s,id:'cmd'})).toBe(false)
  expect(resolveSkill('/my-task hello',[s])?.question).toBe('hello')
  expect(resolveSkill('text /my-task hello',[s])).toBeUndefined()
})

it('rejects paths, expressions and protected files, and never overwrites',async()=>{
  const {parseCommand,execute}=terminal
  for(const raw of ['dir & echo test','type ../note.txt','mkdir ..','type C:\\data.txt','create secrets.txt | hello','type a.txt | hello','type .env','del file.txt','type CON.txt','dir\nnext','create app.cmd | hello'])
    expect(parseCommand(raw)).toBeUndefined()
  const dir=await realpath(await mkdtemp(join(tmpdir(),'x1-command-')))
  try{
    const create=parseCommand('create sample notes.txt | Hello world')
    expect(await execute(dir,create,async()=>false)).toContain('Cancelled')
    expect(await execute(dir,create,async()=>true)).toContain('Created')
    await expect(execute(dir,{...create,text:'Oops'},async()=>true)).rejects.toMatchObject({code:'EEXIST'})
    expect(await readFile(join(dir,'sample notes.txt'),'utf8')).toBe('Hello world')
    expect(await execute(dir,parseCommand('type sample notes.txt'))).toBe('Hello world')
    expect(await execute(dir,parseCommand('mkdir samples'),async()=>true)).toContain('Created')
    if(process.platform==='win32'){
      expect(await execute(dir,parseCommand('dir'))).toContain('sample notes.txt')
      expect(await execute(dir,parseCommand('find notes'))).toBe('sample notes.txt')
    }
  }finally{await rm(dir,{recursive:true,force:true})}
})

it('separates provider protocols and never sends keys in a message body',async()=>{
  for(const provider of ['OpenAI','Claude','Compatible']){
    const c=providers.configure({provider,model:'sample-v1',key:'test-placeholder',url:'https://chat.example/v1/chat/completions'})
    expect(providers.publicInfo(c)).not.toHaveProperty('key')
    const messages=[{role:'system',content:'Tutor'},{role:'user',content:'Hi'}]
    const result=await providers.complete(c,messages,undefined,async(url:unknown,opts:RequestInit={})=>{
      const data=JSON.parse(String(opts.body))
      expect(opts.redirect).toBe('error')
      expect(String(opts.body)).not.toContain('test-placeholder')
      if(provider==='Claude'){
        expect(url).toBe('https://api.anthropic.com/v1/messages')
        expect(data.system).toBe('Tutor')
        expect(data.messages).toHaveLength(1)
        expect(new Headers(opts.headers).get('x-api-key')).toBe('test-placeholder')
        return Response.json({content:[{type:'text',text:'Hello'}]})
      }
      expect(new URL(String(url)).host).toBe(provider==='OpenAI'?'api.openai.com':'chat.example')
      expect(data.messages).toEqual(messages)
      expect(new Headers(opts.headers).get('Authorization')).toBe('Bearer test-placeholder')
      return Response.json({choices:[{message:{content:'Hello'}}]})
    })
    expect(result).toEqual({text:'Hello'})
    expect(await providers.complete(c,messages,undefined,async()=>new Response(null,{status:429}))).toHaveProperty('error')
  }
  for(const url of ['file:///d','http://example.org','https://username@example.org','https://example.org/?token=x'])
    expect(()=>providers.configure({provider:'Compatible',model:'x',key:'test',url})).toThrow()
})

it('keeps local, temporary and cross-provider context out of API requests',()=>{
  const model={id:'A',host:'chat.example',provider:'Compatible',model:'test'}
  const history=[{role:'user',content:'Private'},{role:'assistant',content:'Result'}]
  const turns=[{role:'user',content:'Hi'},{role:'assistant',content:'Hello'}]
  markPair(model,turns)
  const all=history.concat(turns.map((m,i)=>withServerId(m,String(i))))
  expect(canRetryApi(model,JSON.parse(JSON.stringify(all)))).toBe(false)
  expect(canRetryApi(model,history)).toBe(false)
  expect(canRetryApi(model,all)).toBe(true)
  expect(apiInput(model,all,'next')).toEqual([...turns,{role:'user',content:'next'}])
  expect(apiInput({...model,id:'B'},all,'next')).toHaveLength(1)
  selectApi(model)
  expect(activeApi('temp-1')).toBeUndefined()
  selectApi()
})
