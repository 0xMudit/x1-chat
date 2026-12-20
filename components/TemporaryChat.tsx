'use client'
import { MessagesSquare } from 'lucide-react'
import { useStore } from '@/store'

export function TemporaryChat() {
  const {activeId,generating,setActiveId}=useStore()
  const active=!!activeId?.startsWith('temp-')
  function toggle() {
    if(generating)return
    if(active){setActiveId(null);return}
    const id='temp-'+crypto.randomUUID()
    useStore.setState(s=>({
      chats:[{id,title:'Temporary chat',messages:[],pinned:false,createdAt:Date.now()},...s.chats.filter(c=>!c.id.startsWith('temp-'))],
      activeId:id
    }))
  }
  return <button type="button" className="temporary-toggle" role="switch" aria-checked={active}
    aria-label="Temporary chat" disabled={generating} onClick={toggle} title="Temporary chats are cleared when you leave the chat">
    <MessagesSquare size={20}/><span>Temporary chat</span><span className="toggle-track" aria-hidden="true"/>
  </button>
}
