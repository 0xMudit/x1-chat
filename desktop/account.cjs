// OAuth for two fixed destinations only. The renderer never receives the tokens.
const http=require('node:http')
const {randomBytes,createHash}=require('node:crypto')
const notion='https://mcp.notion.com'
const google='https://oauth2.googleapis.com/token'
const random=()=>randomBytes(32).toString('base64url')
async function post(url,data,signal,json=false){
  const r=await fetch(url,{method:'POST',redirect:'error',signal,
    headers:{'content-type':json?'application/json':'application/x-www-form-urlencoded'},
    body:json?JSON.stringify(data):new URLSearchParams(data)})
  if(!r.ok)throw Error('Authorization failed')
  return r.json()
}
function callback(url,state,host){
  if(url.origin!=='http://'+host||url.pathname!=='/'||url.searchParams.get('state')!==state)return
  return url.searchParams.get('code')
}
function credentials(account,result){
  if(typeof result.access_token!=='string'||!result.access_token||result.access_token.length>16000)throw Error()
  const expires=Number(result.expires_in)
  return {...account,token:result.access_token,refresh:result.refresh_token||account.refresh,
    expires:Date.now()+(expires>0?expires:3600)*1000}
}
async function authorize(service,id,secret,open,signal){
  if(!['Notion','Google'].includes(service))throw Error()
  const drive=service==='Google'
  if(drive&&(!/^[\w-]{8,180}\.apps\.googleusercontent\.com$/.test(id)||typeof secret!=='string'||secret.length>300))throw Error()
  const state=random(),verifier=random(),challenge=createHash('sha256').update(verifier).digest('base64url')
  const server=http.createServer()
  let finish
  const result=new Promise(resolve=>{finish=resolve})
  const abort=()=>finish(null)
  signal.addEventListener('abort',abort,{once:true})
  try{
    await new Promise((ok,fail)=>server.once('error',fail).listen(0,'127.0.0.1',ok))
    const host='127.0.0.1:'+server.address().port,redirect='http://'+host+'/'
    server.on('request',(req,res)=>{
      let code
      try{if(req.method==='GET'&&req.headers.host===host)code=callback(new URL(req.url,redirect),state,host)}catch{}
      res.writeHead(code?200:400,{'Content-Type':'text/plain','Cache-Control':'no-store','Connection':'close','Referrer-Policy':'no-referrer'})
      res.end(code?'Return to X1 Chat to finish connecting.':'Sign-in was not completed.')
      if(code)finish(code)
    })
    if(!drive){
      const registered=await post(notion+'/register',{client_name:'X1 Chat',redirect_uris:[redirect],
        token_endpoint_auth_method:'none',grant_types:['authorization_code','refresh_token'],response_types:['code']},signal,true)
      id=registered.client_id
      if(typeof id!=='string'||!id)throw Error()
    }
    const args={client_id:id,redirect_uri:redirect,response_type:'code',state,code_challenge:challenge,code_challenge_method:'S256',
      ...(drive?{scope:'https://www.googleapis.com/auth/drive.metadata.readonly',access_type:'offline',prompt:'consent'}:
      {scope:'default',resource:notion+'/mcp'})}
    signal.throwIfAborted()
    await open((drive?'https://accounts.google.com/o/oauth2/v2/auth':notion+'/authorize')+'?'+new URLSearchParams(args))
    const code=await result
    if(!code)throw Error('Cancelled')
    const client={client_id:id,...(drive&&secret?{client_secret:secret}:{}),...(drive?{}:{resource:notion+'/mcp'})}
    const tokens=await post(drive?google:notion+'/token',{...client,grant_type:'authorization_code',redirect_uri:redirect,code,code_verifier:verifier},signal)
    return credentials({service,client,...(drive?{kind:'direct'}:{kind:'mcp',url:notion+'/mcp',tool:'notion-search',field:'query'})},tokens)
  }finally{
    signal.removeEventListener('abort',abort)
    server.close()
    server.closeAllConnections()
  }
}
async function fresh(item,signal){
  if(!item.client||item.expires>Date.now()+60000)return item
  if(!item.refresh)throw Error('Reconnect your account')
  return credentials(item,await post(item.service==='Google'?google:notion+'/token',
    {...item.client,grant_type:'refresh_token',refresh_token:item.refresh},signal))
}
module.exports={authorize,fresh,callback,credentials}
