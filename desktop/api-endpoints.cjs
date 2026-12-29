// Shared between the settings form and the main process. Never make a request
// while detecting a key prefix. A match only suggests a destination for review.
const presets=require('./api-providers.json')
const suffix={chat:'chat/completions',messages:'messages',responses:'responses'}
function suggestedProvider(key){
  return presets.find(p=>p.prefix && key.startsWith(p.prefix))?.id || ''
}
function endpoint({provider,url,format,auth}){
  const preset=presets.find(p=>p.id===provider)
  if(!preset && provider!=='Compatible')throw Error()
  const protocol=preset?(preset.format||'chat'):(format||'chat')
  if(!Object.hasOwn(suffix,protocol))throw Error()
  const header=!preset && auth?auth:protocol==='messages'?'x-api-key':'bearer'
  if(!['bearer','x-api-key','api-key'].includes(header))throw Error()
  const input=preset?.url||url
  if(typeof input!=='string'||!/^https:\/\/[^/]/i.test(input)||/[\s\\?#]/.test(input))throw Error()
  const target=new URL(input)
  if(target.username||target.password||target.href.length>1024)throw Error()
  const path=target.pathname.replace(/\/+$/,'')
  const tail='/'+suffix[protocol]
  if(!path)target.pathname='/v1'+tail
  else if(/\/v\d+(?:beta)?$/i.test(path)||target.pathname.endsWith('/')&&!path.endsWith(tail))target.pathname=path+tail
  else target.pathname=path
  const list=new URL(target)
  const standard=list.pathname.endsWith(tail)
  if(standard)list.pathname=list.pathname.slice(0,-tail.length)+'/models'
  return {url:target.href,listUrl:standard?list.href:'',format:protocol,auth:header}
}
module.exports={suggestedProvider,endpoint}
