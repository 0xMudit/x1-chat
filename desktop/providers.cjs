const {readEvents}=require('./api-session.cjs')
const {randomUUID}=require('node:crypto')
const {endpoint,suggestedProvider}=require('./api-endpoints.cjs')
function validModel(value){
  return typeof value==='string' && /^[-A-Za-z0-9_./:@+]{1,200}$/.test(value)
}
function configure(arg,discover=false){
  const {provider,key,model}=arg
  if(typeof key!=='string'||!/^[!-~]{1,4096}$/.test(key)||(!discover&&!validModel(model)))throw Error()
  const target=endpoint(arg)
  if(key.length>=10 && (target.url.toLowerCase().includes(key.toLowerCase())||model?.includes(key)))throw Error()
  return {id:randomUUID(),provider,model,key,...target,...(arg.remember===true?{remember:true}:{}),...(arg.stream===false?{stream:false}:{})}
}
function publicInfo({id,provider,model,url,remember=false}){return {id,provider,model,host:new URL(url).host,...(remember?{remember:true}:{})}}
function headers(config){
  const values={'Content-Type':'application/json'}
  if(config.auth==='bearer')values.Authorization='Bearer '+config.key
  else values[config.auth]=config.key
  if(config.format==='messages')values['anthropic-version']='2023-06-01'
  return values
}
async function readJson(res){
  const chunks=[]
  let total=0
  for await (const chunk of res.body){
    if((total+=chunk.length)>4194304)throw Error()
    chunks.push(chunk)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}
async function denied(res){
  await res.body?.cancel()
  return {error:res.status===429?'Provider limit reached. Check quota and try later.':
    [401,403].includes(res.status)?'Check the API key and your access to this provider.':
      'Provider returned HTTP '+res.status+'. Check the endpoint and model ID.'}
}
async function discover(config,signal,request=fetch){
  if(!config.listUrl)return {error:'This endpoint needs a model ID. Enter it manually.'}
  const res=await request(config.listUrl,{method:'GET',headers:headers(config),signal,redirect:'error'})
  if(!res.ok)return denied(res)
  const data=await readJson(res)
  const rows=Array.isArray(data)?data:data.data??data.models
  const names=new Set()
  if(Array.isArray(rows))for(const row of rows){
    const id=typeof row==='string'?row:row?.id??row?.name
    if(!validModel(id)||row?.active===false||row?.capabilities?.completion_chat===false||
      /(?:^|[/-])(embed(?:ding)?|whisper|tts|moderation|rerank)(?:[-/.]|$)/i.test(id))continue
    if(config.key.length>=10&&id.includes(config.key))continue
    names.add(id)
    if(names.size===2000)break
  }
  if(!names.size)return {error:'No chat models found. Enter your model ID manually.'}
  return {models:[...names].sort((a,b)=>a.localeCompare(b,'en',{numeric:true}))}
}
async function complete(config,messages,signal,request=fetch,onText=undefined){
  if(!Array.isArray(messages)||messages.length>25||!messages.length||messages.at(-1).role!=='user')throw Error()
  let size=0
  const input=messages.map(({role,content},i)=>{
    if(typeof content!=='string'||!(role==='user'||role==='assistant'||(i===0&&role==='system')))throw Error()
    size+=content.length
    return {role,content}
  })
  if(size>90000)return {error:'Shorten this message or start a new chat.'}
  const body={model:config.model}
  if(onText && config.stream!==false)body.stream=true
  if(config.format==='responses'){
    body.input=input
    body.store=false
  }else{
    body.messages=input
    if(config.format==='messages'){
      if(input[0].role==='system')body.system=input.shift().content
      body.max_tokens=4096
    }
  }
  const res=await request(config.url,{method:'POST',headers:headers(config),body:JSON.stringify(body),signal,redirect:'error'})
  if(!res.ok)return denied(res)
  if(onText && res.headers.get('content-type')?.includes('text/event-stream'))return readEvents(res,config,onText,signal)
  const data=await readJson(res)
  const content=config.format==='responses'?data.output?.flatMap(o=>o.type==='message'?o.content:[]):
    config.format==='messages'?data.content:data.choices?.[0]?.message?.content
  const text=Array.isArray(content)?content.filter(x=>['text','output_text'].includes(x?.type)).map(x=>x.text).join('\n'):content
  if(typeof text!=='string'||!text.trim()||config.key.length>=10&&text.includes(config.key))return {error:'This model did not return a text answer.'}
  return {text:text.length>48000?text.slice(0,47999)+'…':text}
}
function attach(register,win,dialog,request=fetch,vault=null){
  const items=new Map(),active=new Map()
  let pending,expiry,editing=false,locked=false
  const ready=(async()=>{
    if(!vault)return
    try{
      const saved=(await vault.read()).map(arg=>configure({...arg,remember:true}))
      if(!win.isDestroyed())for(const c of saved)items.set(c.id,c)
    }catch{locked=true}
  })()
  async function save(config,remove=false){
    if(config?.remember){
      if(locked||!vault)throw Error()
      const rows=Array.from(items.values()).filter(item=>item.id!==config.id)
      if(!remove)rows.push(config)
      await vault.write(rows)
    }
    if(!config||win.isDestroyed())return
    if(remove)items.delete(config.id)
    else items.set(config.id,config)
  }
  function forget(){clearTimeout(expiry);pending=undefined}
  win.once('closed',()=>{forget();items.clear();for(const ctrl of active.values())ctrl.abort()})
  register('api-models',async arg=>{
    await ready
    if(arg?.op==='list')return {items:Array.from(items.values(),publicInfo),...(locked?{error:'Could not unlock saved API keys. Session connections still work.'}:{})}
    if(arg?.op==='discard'){
      if(arg.id===pending?.config.id)forget()
      return {}
    }
    if(editing)return {error:'Wait for the current connection request.'}
    editing=true
    try{
      if(!win.isFocused())return {error:'Bring X1 Chat to the front.'}
      if(arg.op==='remove')await save(items.get(arg.id),true)
      else if(items.size>=25)return {error:'Remove a model first.'}
      else if(arg.op==='select'){
        if(!pending||pending.config.id!==arg.id||!pending.models.includes(arg.model))
          return {error:'Your model list expired. Find models again.'}
        const config={...pending.config,model:arg.model}
        await save(config)
        forget()
      }else if(arg.op==='add'||arg.op==='discover'){
        forget()
        const lookup=arg.op==='discover'
        const c=configure(arg,lookup)
        const inferred=suggestedProvider(c.key)
        const warning=inferred && inferred!==c.provider?'This key looks like a '+inferred+' key. Check the destination before continuing.\n\n':''
        const detail=lookup?'Find models at '+c.listUrl+'\nChat at '+c.url+'\n\nThis sends only your key to list models. Choosing one switches text chat to this provider.':
          c.model+'\n'+c.url+'\n\nThis endpoint receives your key when you chat.'
        const ok=await dialog.showMessageBox(win,{title:'X1 Chat · API models',
          message:'Connect to '+new URL(c.url).host+'?',detail:warning+detail+(c.remember?'\nSave this connection encrypted for this Windows user.':'')+'\nYour provider receives chat text and may charge for usage.',
          buttons:['Cancel',lookup?'Find models':'Add and use']})
        if(ok.response!==1||win.isDestroyed())return {error:'Connection cancelled.'}
        if(lookup){
          const result=await discover(c,AbortSignal.timeout(20000),request)
          if(!result.models||win.isDestroyed())return result
          pending={config:c,models:result.models}
          expiry=setTimeout(forget,300000)
          expiry.unref()
          return {id:c.id,models:result.models}
        }
        await save(c)
      }else throw Error()
      return {items:Array.from(items.values(),publicInfo)}
    }catch{return {error:(arg?.remember||pending?.config.remember)?'Check your connection details and Windows encryption, or use a session key.':arg?.op==='discover'?'Could not list models. Check the provider and key or enter a model ID.':'Check the model ID, API key and HTTPS endpoint.'}}
    finally{editing=false}
  })
  register('api-cancel',id=>active.get(id)?.abort())
  register('api-chat',async arg=>{
    const config=items.get(arg?.id)
    if(!config)return {error:'Select an API model in Settings.'}
    if(typeof arg.request!=='string'||active.has(arg.request)||active.size>=4)return {error:'API connection busy.'}
    const ctrl=new AbortController()
    active.set(arg.request,ctrl)
    try{
      return await complete(config,arg.messages,AbortSignal.any([ctrl.signal,AbortSignal.timeout(120000)]),request,delta=>{
        if(!ctrl.signal.aborted&&!win.isDestroyed())win.webContents?.send('yuri:api-delta',{request:arg.request,delta})
      })
    }catch{return {error:'No answer from the API model. Check your connection and provider settings.'}}
    finally{active.delete(arg.request)}
  })
}
module.exports={attach,configure,publicInfo,complete,discover}
