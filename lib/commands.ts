import {builtins,type Skill} from './skills'

const reserved=new Set(['local','api','research','cmd','napolean','napoleon',...builtins.map(s=>s.id)])
export function pluginName(service:string){
  const id=service.toLowerCase()
  return reserved.has(id)||id.startsWith('my-')?'plugin:'+id:id
}

// Only a leading command can send text to a plugin. Keep paths and URLs literal.
// Namespaced aliases keep old connections usable if a new skill takes their name.
export function pluginRequest(text:string){
  const m=/^\/(plugin:)?([a-z][\w-]*)(?=\s|:|$)/i.exec(text.trimStart())
  if(!m||(!m[1]&&pluginName(m[2])!==m[2].toLowerCase()))return
  return text.trimStart()
}

export type Plugin={service:string;host:string;tool?:string;enabled?:boolean}
type Entry={id:string;name:string;kind:'PC'|'Plugin'|'Skill'|'Chat';hint:string}
export function commands(plugins:Plugin[],skills:Skill[],pc:boolean,desktop:boolean,filter:string){
  const list:Entry[]=[]
  if(pc)list.push({id:'napolean',name:'Napolean',kind:'PC',hint:'Find files, open apps or search the web'})
  const seen=new Set<string>()
  for(const p of plugins){
    const id=pluginName(p.service)
    if(p.enabled===false || seen.has(id))continue
    seen.add(id)
    list.push({id,name:p.service,kind:'Plugin',hint:p.tool||p.host})
  }
  if(desktop)list.push(
    {id:'local',name:'Local model',kind:'Chat',hint:'Switch to the model on this PC'},
    {id:'api',name:'API model',kind:'Chat',hint:'Choose a connected provider'},
    {id:'cmd',name:'Folder commands',kind:'Chat',hint:'Work in a folder you choose'})
  list.push({id:'research',name:'Research',kind:'Chat',hint:'Look up a topic with online sources'})
  for(const s of [...skills,...builtins])list.push({id:s.id,name:s.name,kind:'Skill',hint:s.group})
  if(!filter)return list
  const q=filter.toLowerCase()
  const rank=(item:Entry)=>item.id===q?0:item.id.startsWith(q)?1:
    item.id==='napolean'&&'napoleon'.startsWith(q)?1:
    item.name.toLowerCase().startsWith(q)?2:
    (item.id+' '+item.name+(item.kind==='Skill'?' '+item.hint:'')).toLowerCase().includes(q)?3:4
  return list.filter(item=>rank(item)<4).sort((a,b)=>rank(a)-rank(b))
}
