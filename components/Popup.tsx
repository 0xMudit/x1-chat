'use client'
import { useRef, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { AlertTriangle, ArrowDownToLine, Globe2, Info, PencilLine, ShieldCheck, Trash2, X } from 'lucide-react'

export type PopupSpec = {
  title: string
  detail?: string
  note?: string
  label?: string
  kind?: 'danger' | 'question' | 'input' | 'info' | 'search' | 'error' | 'update'
  buttons: string[]
  placeholder?: string
}

// Index zero always dismisses. The same card is bundled in the isolated desktop review window.
export function Popup({spec, finish, standalone=false}:{
  spec: PopupSpec
  finish: (index:number, value:string)=>void
  standalone?: boolean
}) {
  const [value,setValue] = useState('')
  const cancel = useRef<HTMLButtonElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const {kind='question', title, buttons, detail, note, label} = spec
  const Icon = {danger:Trash2, question:ShieldCheck, info:Info, input:PencilLine, search:Globe2, error:AlertTriangle, update:ArrowDownToLine}[kind]
  const close = () => finish(0,'')
  const description = detail || note
  return <Dialog.Root open onOpenChange={open=>{if(!open)close()}}>
    <Dialog.Portal>
      {!standalone && <Dialog.Overlay className="x1-shade"/>}
      <div className={'x1-center'+(standalone?' x1-window':'')}>
        <Dialog.Content className="x1-popup" data-kind={kind} role="alertdialog"
          {...(!description ? {'aria-describedby':undefined} : {})}
          onOpenAutoFocus={e=>{e.preventDefault();(input.current || cancel.current)?.focus()}}
          onPointerDownOutside={e=>e.preventDefault()}>
          <div className="x1-popup-head">
            <span><Icon size={19} aria-hidden/></span>
            <strong>{label || 'X1 Chat'}</strong>
            <button aria-label="Close" onClick={close}><X size={17}/></button>
          </div>
          <Dialog.Title>{title}</Dialog.Title>
          {description && <Dialog.Description asChild>
            <div className="x1-popup-copy" tabIndex={0}>
              {detail && <div dir="auto">{detail}</div>}
              {note && <p>{note}</p>}
            </div>
          </Dialog.Description>}
          {kind==='input' && <input aria-label={title} ref={input} autoComplete="off" maxLength={500}
            placeholder={spec.placeholder} value={value} onChange={e=>setValue(e.target.value)}
            onKeyDown={e=>{
              if(e.key==='Enter' && !e.nativeEvent.isComposing && value.trim()){
                e.preventDefault()
                finish(1,value)
              }
            }}/>}
          <div className="x1-popup-actions">
            {buttons.map((button,i)=><button key={i} ref={i===0?cancel:undefined}
              disabled={kind==='input' && i>0 && !value.trim()}
              data-action={i>0 || buttons.length===1} onClick={()=>finish(i,value)}>{button}</button>)}
          </div>
        </Dialog.Content>
      </div>
    </Dialog.Portal>
  </Dialog.Root>
}
