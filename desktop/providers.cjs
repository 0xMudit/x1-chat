// API profiles and keys live only in the main process for this window's lifetime.
const {randomUUID}=require('node:crypto')
const endpoints={
  OpenAI:'https://api.openai.com/v1/chat/completions',
  Claude:'https://api.anthropic.com/v1/messages'
}
function configure({provider,model,key,url}){
  if(!['OpenAI','Claude','Compatible'].includes(provider) ||
    typeof key!=='string'||!/^[!-~]{1,4096}$/.test(key)||
    typeof model!=='string'||!/^[-A-Za-z0-9_./:]{1,160}$/.test(model))throw Error()
  const target=new URL(endpoints[provider]||url)
  if(target.protocol!=='https:'||target.username||target.password||target.search||target.hash||target.href.length>1024)throw Error()
  return {id:randomUUID(),provider,model,url:target.href,key}
}
function publicInfo({id,provider,model,url}){return {id,provider,model,host:new URL(url).host}}
async function complete(config,messages,signal,request=fetch){
  if(!Array.isArray(messages)||messages.length>25||!messages.length||messages.at(-1).role!=='user')throw Error()
  let size=0
  const input=messages.map(({role,content},i)=>{
    if(typeof content!=='string'||!(role==='user'||role==='assistant'||(i===0&&role==='system')))throw Error()
    size+=content.length
    return {role,content}
  })
  if(size>90000)return {error:'Shorten this message or start a new chat.'}
  const headers={'Content-Type':'application/json'}
  const body={model:config.model,messages:input}
  if(config.provider==='Claude'){
    headers['anthropic-version']='2023-06-01'
    headers['x-api-key']=config.key
    if(input[0].role==='system')body.system=input.shift().content
    body.max_tokens=4096
  }else headers.Authorization='Bearer '+config.key
  const res=await request(config.url,{method:'POST',headers,body:JSON.stringify(body),signal,redirect:'error'})
  if(!res.ok){
    await res.body?.cancel()
    return {error:res.status===429?'Provider limit reached. Check quota and try later.':
      [401,403].includes(res.status)?'Check the API key and model access in Settings.':'Provider returned HTTP '+res.status+'. Check the endpoint and model ID.'}
  }
  const chunks=[]
  let total=0
  for await (const chunk of res.body){
    if((total+=chunk.length)>4194304)throw Error()
    chunks.push(chunk)
  }
  const data=JSON.parse(Buffer.concat(chunks).toString('utf8'))
  const text=config.provider==='Claude'?data.content?.filter(x=>x.type==='text').map(x=>x.text).join('\n'):data.choices?.[0]?.message?.content
  if(typeof text!=='string'||!text.trim())return {error:'This model did not return a text answer.'}
  return {text:text.length>48000?text.slice(0,47999)+'…':text}
}
function attach(register,win,dialog){
  const items=new Map(),active=new Map()
  win.once('closed',()=>{items.clear();for(const ctrl of active.values())ctrl.abort()})
  register('api-models',async arg=>{
    try{
      if(!win.isFocused())return {error:'Bring X1 Chat to the front.'}
      if(arg.op==='add'){
        if(items.size>=25)return {error:'Remove a model first.'}
        const c=configure(arg)
        const ok=await dialog.showMessageBox(win,{title:'X1 Chat · API models',message:'Add this model for this session?',detail:c.model+'\n'+c.url+'\n\nThis endpoint receives your API key and chat text when you use this model. Your provider may charge for usage.',buttons:['Cancel','Add connection']})
        if(ok.response!==1||win.isDestroyed())return {error:'Connection cancelled.'}
        items.set(c.id,c)
      }else if(arg.op==='remove')items.delete(arg.id)
      else if(arg.op!=='list')throw Error()
      return {items:Array.from(items.values(),publicInfo)}
    }catch{return {error:'Check the model ID, API key and HTTPS endpoint.'}}
  })
  register('api-cancel',id=>active.get(id)?.abort())
  register('api-chat',async arg=>{
    const config=items.get(arg?.id)
    if(!config)return {error:'Select an API model in Settings.'}
    if(typeof arg.request!=='string'||active.has(arg.request)||active.size>=4)return {error:'API connection busy.'}
    const ctrl=new AbortController()
    active.set(arg.request,ctrl)
    try{
      return await complete(config,arg.messages,AbortSignal.any([ctrl.signal,AbortSignal.timeout(120000)]))
    }catch{return {error:'No answer from the API model. Check your connection and provider settings.'}}
    finally{active.delete(arg.request)}
  })
}
module.exports={attach,configure,publicInfo,complete}
