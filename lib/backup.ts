import type { Chat } from '@/types'
import type { Desk } from './workspace'

export function archive(chats: Chat[], desk: Desk, includeNotes: boolean) {
  const saved=chats.filter(c=>!c.id.startsWith('temp-')&&desk.shelves?.[c.id]!=='bin')
  const indexes=new Map(saved.map((c,i)=>[c.id,i]))
  const projects=saved.map(c=>desk.folders[c.id]||'')
  const instructions=includeNotes ? [...new Set(projects)].filter(Boolean)
    .map(name=>[name,desk.notes['p:'+name]]).filter(([,text])=>text) : []
  return {
    format:'x1-archive-2',chats:saved,projects,instructions,
    branches:saved.map(c=>indexes.get(desk.parents[c.id])??-1),
    stars:saved.map(c=>c.messages.map((_,i)=>i).filter(i=>desk.pins[c.id+'/'+i]))
  }
}

export function restoredMetadata(ids:string[],desk:Desk,branches:unknown,instructions:unknown){
  const parents={...desk.parents},notes={...desk.notes}
  // Only connect new copies to other chats in this archive. Reject cycles.
  if(Array.isArray(branches)&&branches.length===ids.length){
    ids.forEach((id,i)=>{
      const parent=branches[i]
      if(!Number.isInteger(parent)||parent<0||parent>=ids.length)return
      let at=parent
      for(let n=0;n<ids.length;n++){
        if(at===i)return
        if(at===-1){parents[id]=ids[parent];return}
        if(!Number.isInteger(at)||at<0||at>=ids.length)return
        at=branches[at]
      }
    })
  }
  const existing=new Set([...desk.categories,...Object.values(desk.folders)])
  if(Array.isArray(instructions))for(const pair of instructions.slice(0,ids.length)){
    if(!Array.isArray(pair))continue
    const [name,text]=pair
    if(typeof name!=='string'||!name.trim()||name.length>50||existing.has(name)||
      typeof text!=='string'||text.length>1800||!text.trim())continue
    notes['p:'+name]??=text
  }
  return {parents,notes}
}
