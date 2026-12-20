const fs=require('node:fs/promises')
const path=require('node:path')
const {runMcp,readResult,endpoint}=require('./mcp-client.cjs')
const browsers=require('./browsers.cjs')
const labels={Google:'Google Drive',Brave:'Brave Search',Chrome:'Chrome',Notion:'Notion',Discord:'Discord'}
const hosts={Google:'www.googleapis.com',Brave:'api.search.brave.com',Notion:'api.notion.com',Discord:'discord.com'}

function parse(text){
  if(typeof text!=='string'||text.length>4000)return
  const s=text.trim().replace(/^(?:(?:hey )?yuri[ ,]+)?(?:(?:please|can you|could you)\s+)?/i,'')
  const shop=s.match(/^(?:(?:open|go to|search|visit)\s+)?amazon(\.in|\.com)?\s+(?:(?:and\s+)?(?:buy|find|show|search|look up|order)(?:\s+(?:for|me))?\s+|for\s+)(.+?)(?:\s+(?:in|on|using)\s+(brave|chrome|firefox))?$/i)
  if(shop){
    const query=shop[2].replace(/^(?:a|an)\s+/i,'').trim()
    const url=new URL('https://www.amazon'+(shop[1]?.toLowerCase()||'.com')+'/s')
    url.searchParams.set('k',query)
    return {url:url.href,browser:shop[3]&&shop[3][0].toUpperCase()+shop[3].slice(1).toLowerCase(),shop:true}
  }
  const open=s.match(/^open (notion|discord|amazon|google drive)(?: in (chrome|brave|firefox))?$/i)
  if(open)return {url:({notion:'https://www.notion.so/',discord:'https://discord.com/app',amazon:'https://www.amazon.com/','google drive':'https://drive.google.com/'})[open[1].toLowerCase()],
    browser:open[2]&&open[2][0].toUpperCase()+open[2].slice(1).toLowerCase()}
  const send=s.match(/^(?:send (?:a )?(?:message |message to |to )?discord(?: message)?|post (?:to|on) discord|discord send)(?:\s*[:,]\s*|\s+)(.+)$/is)
  if(send)return {service:'Discord',text:send[1].trim()}
  const search=s.match(/^(?:search (notion|google drive|brave search)(?: for)?|brave search(?: for)?)\s+(.+)$/is)
  if(search)return {service:search[1]?.toLowerCase()==='notion'?'Notion':search[1]?.toLowerCase()==='google drive'?'Google':'Brave',text:search[2].trim()}
  const m=s.match(/^(?:use|ask|run) (google(?: drive)?|brave(?: search)?|chrome|notion|discord)(?: mcp)?(?:\s+to\s+|\s*:\s*)(.+)$/is)
  if(m)return {service:Object.keys(labels).find(x=>m[1].toLowerCase().startsWith(x.toLowerCase())),text:m[2].trim(),explicit:true}
}

function validate(c){
  if(!c || !Object.hasOwn(labels,c.service)||typeof c.token!=='string'||c.token.length>5000||/[\r\n]/.test(c.token))throw Error()
  if(c.kind==='mcp'){
    const url=endpoint(c.url)
    if(url.length>1000||!(/^[\w.:-]{1,128}$/).test(c.tool)||!(/^[\w.-]{1,100}$/).test(c.field))throw Error()
    return {service:c.service,kind:'mcp',url,token:c.token,tool:c.tool,field:c.field}
  }
  if(c.kind!=='direct'||!hosts[c.service]||!c.token.trim())throw Error()
  if(c.service==='Discord'&&!/^https:\/\/discord\.com\/api\/(?:v10\/)?webhooks\/\d{10,22}\/[\w.-]{16,200}$/.test(c.token))throw Error()
  return {service:c.service,kind:'direct',token:c.token.trim()}
}

async function direct(config,text,signal,request=fetch){
  const token=config.token
  const headers={'Content-Type':'application/json'}
  let url, body
  switch(config.service){
    case 'Google': {
      const escaped=text.replaceAll('\\','\\\\').replaceAll("'","\\'")
      const query=new URLSearchParams({q:"trashed = false and name contains '"+escaped+"'",pageSize:'10',fields:'files(name,webViewLink)'})
      url='https://www.googleapis.com/drive/v3/files?'+query
      headers.Authorization='Bearer '+token
      break
    }
    case 'Notion':
      url='https://api.notion.com/v1/search'
      headers.Authorization='Bearer '+token
      headers['Notion-Version']='2025-09-03'
      body={query:text,page_size:10}
      break
    case 'Discord':
      url=token+'?wait=true'
      body={content:text,allowed_mentions:{parse:[]}}
      break
    case 'Brave':
      url='https://api.search.brave.com/res/v1/web/search?'+new URLSearchParams({q:text,count:'5'})
      headers['X-Subscription-Token']=token
      break
    default: throw Error()
  }
  const res=await request(url,{headers,signal,redirect:'error',method:body?'POST':'GET',body:body&&JSON.stringify(body)})
  const data=await readResult(res)
  if(config.service==='Discord'){
    if(!data.id)throw Error('No receipt')
    return 'Discord confirmed delivery.'
  }
  const rows=data.files||data.results||data.web?.results||[]
  return rows.slice(0,10).map(row=>{
    const title=row.name||(typeof row.title==='string'?row.title:null)||
      (row.title||Object.values(row.properties||{}).find(p=>p.type==='title')?.title||[]).map(t=>t.plain_text).join('')
    return [title||'Untitled',row.webViewLink||row.url].filter(Boolean).join(' — ')
  }).join('\n').slice(0,6000)||'No matching results.'
}

function attach({win,app,register,dialog,session,safeStorage}){
  const file=path.join(app.getPath('userData'),'connections.bin')
  let active,editing=false
  async function load(){
    try{return JSON.parse(safeStorage.decryptString(await fs.readFile(file)))}
    catch(e){if(e.code==='ENOENT')return {};throw Error('Could not open protected connections.')}
  }
  async function save(items){
    if(!safeStorage.isEncryptionAvailable())throw Error('Windows encryption unavailable')
    const blob=safeStorage.encryptString(JSON.stringify(items))
    await fs.writeFile(file+'.tmp',blob,{mode:0o600})
    await fs.rename(file+'.tmp',file)
  }
  const describe=items=>Object.values(items).map(c=>({service:c.service,kind:c.kind,
    host:c.url?new URL(c.url).host:hosts[c.service],tool:c.tool,field:c.field}))
  async function allow(message,detail,verb){
    if(win.isDestroyed())return false
    if(win.isMinimized())win.restore()
    win.show();win.focus()
    const result=await dialog.showMessageBox(win,{title:'X1 Chat · Connections',type:'question',
      buttons:['Cancel',verb],message,detail,noLink:true,defaultId:0,cancelId:0})
    return result.response===1 && !win.isDestroyed()
  }
  register('connections',async input=>{
    if(editing||active)return {error:'Wait for the current connection request.'}
    editing=true
    try{
      const items=await load()
      if(input?.op==='list')return {items:describe(items)}
      if(!win.isFocused())return {error:'Bring X1 Chat to the front first.'}
      if(!Object.hasOwn(labels,input?.service))throw Error()
      if(input.op==='remove'){
        delete items[input.service]
      }else if(input.op==='signin'){
        if(!['Google','Notion'].includes(input.service))throw Error()
        if(!await allow('Connect '+input.service+'?',input.service==='Google'?'Allow Drive file metadata searches. Sign in with your Google desktop OAuth client.':'Allow searches of the Notion workspace you select. Review the access granted in your browser.','Open browser'))return {error:'Cancelled.'}
        const control=new AbortController()
        active=control
        const signal=AbortSignal.any([control.signal,AbortSignal.timeout(180000)])
        try{
          const connected=await require('./account.cjs').authorize(input.service,input.clientId,input.token,
            url=>require('electron').shell.openExternal(url),signal)
          if(connected.kind==='mcp'){
            const tools=await runMcp(connected,null,signal)
            if(!tools.some(t=>t.name===connected.tool&&t.fields.includes('query')))throw Error()
          }
          items[input.service]=connected
        }catch{return {error:'Sign-in did not finish. Check the permissions or use a service token.'}}
        finally{active=undefined}
      }else if(input.op==='discover'||input.op==='save'){
        const c=validate(input.op==='discover'?{...input,kind:'mcp',tool:'check',field:'query'}:input)
        if(c.kind==='mcp'){
          if(!await allow('Connect to this MCP server?',c.url+'\nOnly continue if you trust this endpoint. '+(c.token?'It will receive the supplied bearer token.':''),'List tools'))return {error:'Connection cancelled.'}
          const tools=await runMcp(c,null,AbortSignal.timeout(16000))
          if(input.op==='discover')return {tools}
          const selected=tools.find(t=>t.name===c.tool)
          if(!selected?.fields.includes(c.field)||selected.required.some(k=>k!==c.field))
            return {error:'Choose a tool that accepts one text field with no other required inputs.'}
        }
        items[c.service]=c
      }else throw Error()
      await save(items)
      return {items:describe(items)}
    }catch{return {error:'Check the endpoint, credentials and Windows encryption. MCP needs a trusted Streamable HTTP endpoint.'}}
    finally{editing=false}
  })
  const cancel=()=>active?.abort()
  register('tool-cancel',cancel)
  win.once('closed',cancel)
  register('tool-request',async text=>{
    const task=parse(text)
    if(!task)return
    if(active||editing)return {reply:'A connection is busy. Wait for it to finish.'}
    const control=new AbortController()
    active=control
    const epoch=session.generation()
    const stopped=()=>control.signal.aborted||win.isDestroyed()||session.generation()!==epoch
    const cancelled={reply:'Cancelled before sending the request.'}
    try{
      if(session.background())session.restore()
      if(task.url){
        const browser=await browsers.choose(win,dialog,task)
        if(!browser||stopped())return cancelled
        await browsers.launch(browser,task.url)
        return {reply:task.shop?'Opened Amazon search in '+browser.name+'. Review the results and complete any purchase yourself. No order was placed.':'Opened the website in '+browser.name+'.'}
      }
      if(task.explicit&&!/\bmcp\b/i.test(text)&&['Chrome','Brave','Google'].includes(task.service))return
      const items=await load()
      let config=items[task.service]
      if(!config)return {reply:'Set up '+labels[task.service]+' in Settings → Connections first.'}
      if(!task.text||task.text.length>1800||/[\u0000-\u0008\u202a-\u202e\u2066-\u2069]/.test(task.text))
        return {reply:'Use a plain text request of up to 1,800 characters.'}
      const mcp=config.kind==='mcp'
      if(task.explicit&&/\bmcp\b/i.test(text)&&!mcp)return {reply:'Set up an MCP connection for this provider first.'}
      const post=!mcp&&task.service==='Discord'
      const target=mcp?config.url+'\nTool '+config.tool+' · '+config.field:post?'Discord webhook ending in '+config.token.split('/').at(-2).slice(-6):hosts[task.service]
      const question=mcp?'Run this '+task.service+' MCP tool?':post?'Send this message to Discord?':'Search '+labels[task.service]+'?'
      if(stopped()||!await allow(question,target+'\n\n'+task.text,post?'Send message':mcp?'Run once':'Search')||stopped())return cancelled
      const signal=AbortSignal.any([control.signal,AbortSignal.timeout(30000)])
      const refreshed=await require('./account.cjs').fresh(config,signal)
      if(refreshed!==config){config=items[task.service]=refreshed;await save(items)}
      if(stopped())return cancelled
      const result=mcp?await runMcp(config,{[config.field]:task.text},signal):await direct(config,task.text,signal)
      const reply=post?'Discord confirmed delivery.':labels[task.service]+' returned a result.'
      // Display tool output as a literal block. It is never an instruction to run another tool.
      const literal=result.replaceAll('\u0060','ˋ').replaceAll('\r','')
      return {reply,content:post?undefined:reply+'\n\n~~~text\n'+literal.replaceAll('~~~','~ ~ ~')+'\n~~~'}
    }catch{
      return {reply:'Could not confirm the result. Check the destination before retrying, then review Settings → Connections.'}
    }finally{active=undefined}
  })
  return cancel
}
module.exports={attach,parse,validate,direct}
