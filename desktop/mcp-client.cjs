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

async function runMcp(config,call,signal,request=fetch){
  const url=endpoint(config.url)
  const headers={'Content-Type':'application/json',Accept:'application/json, text/event-stream'}
  if(config.token)headers.Authorization='Bearer '+config.token
  let seq=0
  async function rpc(method,params,notify=false){
    const id=notify?undefined:++seq
    const res=await request(url,{method:'POST',redirect:'error',signal,headers:{...headers},
      body:JSON.stringify({jsonrpc:'2.0',id,method,params})})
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
      return (result.content||[]).filter(c=>c.type==='text').map(c=>String(c.text)).join('\n').slice(0,6000) ||
        JSON.stringify(result.structuredContent??{}).slice(0,6000)
    }
    const tools=[]
    let cursor
    for(let i=0;i<5;i++){
      const result=await rpc('tools/list',cursor?{cursor}:{})
      for(const item of result.tools){
        if(typeof item.name==='string' && /^[a-zA-Z0-9_.:-]{1,128}$/.test(item.name)){
          const schema=item.inputSchema||{}
          tools.push({name:item.name,fields:Object.entries(schema.properties||{}).filter(([,s])=>!s?.type||s.type==='string').map(([k])=>k).slice(0,50),
            required:Array.isArray(schema.required)?schema.required.filter(v=>typeof v==='string').slice(0,50):[]})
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
