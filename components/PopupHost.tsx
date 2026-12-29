'use client'
import { usePopups } from '@/lib/dialogs'
import { Popup } from './Popup'

export function PopupHost(){
  const current = usePopups(s=>s.queue[0])
  return current ? <Popup key={current.id} spec={current.spec} finish={current.finish}/> : null
}
