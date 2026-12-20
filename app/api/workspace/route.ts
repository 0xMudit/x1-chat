import {workspaceData,restoreChats} from '@/lib/db'
import {isValidImageList,isValidPerf,MAX_CONTENT_LEN,MAX_TITLE_LEN} from '@/lib/validate'
import type {Chat,Message} from '@/types'
export const dynamic='force-dynamic'
export function GET(){return new Response(workspaceData(),{headers:{'Content-Type':'application/json','Cache-Control':'no-store'}})}
function local(req:Request){
  const origin=req.headers.get('origin')
  if(req.headers.get('content-type')?.split(';')[0]!=='application/json')return false
  if(!origin)return true
  try{return new URL(origin).host===req.headers.get('host')}catch{return false}
}
export async function PUT(req:Request){
  const text=await req.text()
  if(!local(req)||text.length>4000000||!text.startsWith('{'))return new Response(null,{status:400})
  try{JSON.parse(text);workspaceData(text);return new Response(null,{status:204})}catch{return new Response(null,{status:400})}
}
export async function POST(req:Request){
  if(!local(req))return new Response(null,{status:403})
  const chats=await req.json().catch(()=>null)
  const valid=(m:Message)=>m&&['user','assistant','system'].includes(m.role)&&typeof m.content==='string'&&m.content.length<=MAX_CONTENT_LEN&&
    (!m.images||isValidImageList(m.images))&&(!m.perf||isValidPerf(m.perf))
  if(!Array.isArray(chats)||!chats.length||chats.length>2000||!chats.every((c:Chat)=>c&&typeof c.title==='string'&&c.title.trim()&&c.title.length<=MAX_TITLE_LEN&&typeof c.pinned==='boolean'&&Array.isArray(c.messages)&&c.messages.every(valid)))return new Response(null,{status:400})
  return Response.json(restoreChats(chats))
}
