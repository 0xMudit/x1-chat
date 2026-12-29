// Streamable HTTP MCP client for user-selected endpoints. No local commands,
// redirects, server-initiated tools or ambient credentials.
const VERSION='2025-06-18'
const limit=2*1024*1024
function endpoint(input){
  const url=new URL(input)
  const loopback=['localhost','127.0.0.1','[::1]'].includes(url.hostname)
  if(url.username||url.password||url.hash||url.search||
    !(url.protocol==='https:'||url.protocol==='http:'&&loopback))throw Error('Invalid endpoint')
  return url.href
}

async function readResult(res,id){
  if(!res.ok)throw Error('HTTP '+res.status)
  const events=res.headers.get('content-type')?.includes('text/event-stream')
  let size=0,buffer=''
  const decoder=new TextDecoder()
  for await(const chunk of res.body){
    if((size+=chunk.length)>limit)throw Error('Response too large')
    buffer+=decoder.decode(chunk,{stream:true})
    if(events){
      const blocks=buffer.split(/\r?\n\r?\n/)
      buffer=blocks.pop()
      for(const block of blocks){
        const data=block.split(/\r?\n/).filter(s=>s.startsWith('data:')).map(s=>s.slice(5)).join('\n')
        if(!data)continue
        const obj=JSON.parse(data)
        if(obj.id===id && !obj.method)return obj
      }
    }
  }
  if(events)throw Error('No matching response')
  return JSON.parse(buffer+decoder.decode())
}

// Extract readable excerpts from the two documentation search formats.
// Leave other tools and changed response formats as plain text.
// Cut between records when possible. Slicing a JSON string destroys every hit.
function fitResult(text){
  if(text.length<=6000)return text
  try{
    const data=JSON.parse(text)
    if(typeof data==='string')return data.slice(0,5999)+'…'
    const rows=Array.isArray(data)?data:data?.results
    if(Array.isArray(rows)){
      const kept=[]
      for(const row of rows.slice(0,12)){
        if(JSON.stringify([...kept,row]).length>5900)break
        kept.push(row)
      }
      if(kept.length){
        if(kept.length<rows.length)kept.push('More results available. Narrow your search to see them.')
        return JSON.stringify(kept)
      }
    }
  }catch{ /* Non-JSON text. */ }
  return text.slice(0,5999)+'…'
}

function documentation(config,text){
  const preset=require('./plugins.json').find(p=>p.url===config.url&&p.tool===config.tool)
  const excerpt=(title,url,body)=>{
    const content=body.trim()
    return [title,url,content.length>990?content.slice(0,990)+'…':content].filter(Boolean).join('\n')
  }
  if(preset?.service==='Learn'){
    try{
      const {results}=JSON.parse(text)
      if(Array.isArray(results)&&results.length)return results.slice(0,4)
        .map(row=>excerpt(row.title,row.contentUrl||row.url,row.content)).join('\n\n')
    }catch{ /* fall through to raw result */ }
  }
  if(preset?.service==='Cloudflare'){
    const rows=text.split('<result>',5).slice(1).map(row=>{
      const body=row.split('<text>')[1]?.split('</text>')[0]
      if(!body)return ''
      const heading=body.indexOf('\n# ')
      return excerpt(row.match(/<title>([^<]+)</)?.[1],row.match(/<url>([^<]+)</)?.[1],
        heading>=0?body.slice(heading+1):body)
    })
    if(rows.some(Boolean))return rows.filter(Boolean).join('\n\n')
  }
  return text
}

async function runMcp(config,call,signal,request=fetch){
  const url=endpoint(config.url)
  const headers={'Content-Type':'application/json',Accept:'application/json, text/event-stream'}
  if(config.token)headers.Authorization='Bearer '+config.token
  let seq=0
  async function rpc(method,params,notify=false){
    const id=notify?undefined:++seq
    const send=()=>request(url,{method:'POST',redirect:'error',signal,headers:{...headers},
      body:JSON.stringify({jsonrpc:'2.0',id,method,params})})
    // Retry discovery once on a dropped connection. Never replay a tool call.
    const discover=method==='initialize'||method==='tools/list'
    let res
    try{
      res=await send()
    }catch(err){
      if(!discover||signal?.aborted||!['ECONNRESET','ETIMEDOUT','UND_ERR_CONNECT_TIMEOUT','UND_ERR_SOCKET','EAI_AGAIN'].includes(err?.cause?.code))throw err
    }
    if(discover && (!res || [502,503,504].includes(res.status) && !res.headers.get('retry-after'))){
      await res?.body?.cancel()
      signal?.throwIfAborted()
      res=await send()
    }
    if(!res.ok)throw Error('HTTP '+res.status)
    if(notify){await res.body?.cancel();return}
    const data=await readResult(res,id)
    if(data.jsonrpc!=='2.0'||data.id!==id||data.error||!data.result)throw Error('Invalid tool response')
    if(method==='initialize'){
      const session=res.headers.get('mcp-session-id')
      if(session)headers['Mcp-Session-Id']=session
      const v=data.result.protocolVersion
      if(![VERSION,'2025-03-26','2025-11-25'].includes(v))throw Error('Unsupported protocol')
      headers['MCP-Protocol-Version']=v
    }
    return data.result
  }
  try{
    await rpc('initialize',{protocolVersion:VERSION,capabilities:{},clientInfo:{name:'x1-chat',version:require('../package.json').version}})
    await rpc('notifications/initialized',{},true)
    if(call){
      const result=await rpc('tools/call',{name:config.tool,arguments:call})
      if(result.isError)throw Error('Tool failed')
      const text=(result.content||[]).filter(c=>c.type==='text').map(c=>String(c.text)).join('\n') ||
        JSON.stringify(result.structuredContent??{})
      return fitResult(documentation(config,text))
    }
    const tools=[]
    let cursor
    for(let i=0;i<5;i++){
      const result=await rpc('tools/list',cursor?{cursor}:{})
      for(const item of result.tools){
        if(typeof item.name==='string' && /^[a-zA-Z0-9_.:-]{1,128}$/.test(item.name)){
          const schema=item.inputSchema||{}
          const required=schema.required??[]
          if(!Array.isArray(required)||required.length>50||required.some(k=>typeof k!=='string'))continue
          const fields=Object.entries(schema.properties||{}).filter(([k,s])=>
            /^[-\w.]{1,100}$/.test(k)&&!Object.hasOwn(Object.prototype,k)&&(!s?.type||s.type==='string'))
            .map(([k])=>k).slice(0,50)
          tools.push({name:item.name,fields,required:[...new Set(required)]})
        }
        if(tools.length>=200)return tools
      }
      cursor=result.nextCursor
      if(!cursor)break
    }
    return tools
  }finally{
    if(headers['Mcp-Session-Id'])await request(url,{method:'DELETE',redirect:'error',headers,signal:AbortSignal.timeout(2000)})
      .then(res=>res.body?.cancel()).catch(()=>{})
  }
}
module.exports={runMcp,readResult,endpoint}
