'use client'
import {useEffect,useLayoutEffect,useRef,useState,type RefObject,type KeyboardEvent} from 'react'
import {createPortal} from 'react-dom'
import {Puzzle,Settings2} from 'lucide-react'

type Plugin = {service:string;host:string;tool?:string;enabled?:boolean}

export function mentionAt(value:string,caret:number) {
  const match=value.slice(0,caret).match(/(?:^|\s)@([\w-]*)$/)
  if (!match) return null
  const end=caret+(value.slice(caret).match(/^[\w-]*/)?.[0].length||0)
  return {start:caret-match[1].length-1,end,filter:match[1].toLowerCase()}
}

export function usePlugins(ref:RefObject<HTMLTextAreaElement|null>){
  const [plugins,setPlugins]=useState<Plugin[]>([])
  const [token,setToken]=useState<ReturnType<typeof mentionAt>>(null)
  const [highlight,select]=useState(0)
  const [style,position]=useState<React.CSSProperties>({})
  const menu=useRef<HTMLDivElement>(null)
  const matches=plugins.filter(p=>p.service.toLowerCase().includes(token?.filter||''))
  const index=Math.min(highlight,matches.length)
  useEffect(()=>{
    let epoch=0
    const load=async()=>{
      const turn=++epoch
      if(!window.yuri?.connections)return
      try{
        const list=await window.yuri.connections({op:'list'})
        if(epoch===turn)setPlugins((list.items||[]).filter(item=>item.enabled!==false))
      }catch{if(epoch===turn)setPlugins([])}
    }
    void load()
    window.addEventListener('x1-plugins-changed',load)
    return ()=>{epoch++;window.removeEventListener('x1-plugins-changed',load)}
  },[])
  function close(){setToken(null)}
  function check(){
    const el=ref.current
    if(!el || !window.yuri?.connections || el.selectionStart!==el.selectionEnd)return close()
    setToken(mentionAt(el.value,el.selectionStart))
    select(0)
  }
  useLayoutEffect(()=>{
    if(!token)return
    function update(){
      const el=ref.current
      if(!el)return
      const box=el.getBoundingClientRect()
      const width=Math.min(326,window.innerWidth-24)
      const above=box.top>window.innerHeight-box.bottom
      position({width,left:Math.max(12,Math.min(box.left,window.innerWidth-width-12)),
        maxHeight:Math.min(270,Math.max(90,(above?box.top:window.innerHeight-box.bottom)-22)),
        ...(above?{bottom:window.innerHeight-box.top+6}:{top:box.bottom+6})})
    }
    update()
    window.addEventListener('resize',update)
    window.addEventListener('scroll',update,true)
    return ()=>{window.removeEventListener('resize',update);window.removeEventListener('scroll',update,true)}
  },[ref,token])
  useEffect(()=>{
    if(token)menu.current?.querySelector('[aria-selected=true]')?.scrollIntoView({block:'nearest'})
  },[token,index])
  function choose(plugin?:Plugin){
    const el=ref.current
    if(!el||!token)return
    if(plugin){
      el.setRangeText('@'+plugin.service+(el.value[token.end]===' '?'':' '),token.start,token.end,'end')
      el.dispatchEvent(new Event('input',{bubbles:true}))
      el.focus()
    }else window.dispatchEvent(new Event('x1-plugins'))
    close()
  }
  function key(e:KeyboardEvent<HTMLTextAreaElement>){
    if(!token||e.nativeEvent.isComposing)return false
    if(e.key==='Escape')close()
    else if(e.key==='ArrowDown'||e.key==='ArrowUp')select((index+(e.key==='ArrowDown'?1:-1)+matches.length+1)%(matches.length+1))
    else if((e.key==='Enter'&&!e.shiftKey)||e.key==='Tab')choose(matches[index])
    else return false
    e.preventDefault()
    return true
  }
  const panel=token&&createPortal(
    <div ref={menu} className="plugin-popup" style={style} role="listbox" id="plugin-options" aria-label="Plugins"
      onMouseDown={e=>e.preventDefault()}>
      <div className="px-3 py-1.5 text-xs text-muted-foreground">{matches.length?'Enabled plugins':plugins.length?'No matching plugins':'No enabled plugins'}</div>
      {matches.map((item,i)=><button key={item.service} type="button" tabIndex={-1} role="option" id={'plugin-'+i}
        aria-selected={i===index} onMouseMove={()=>select(i)} onClick={()=>choose(item)}>
        <Puzzle size={16}/><span className="min-w-0"><strong>@{item.service}</strong>
        <small>{item.tool||item.host}</small></span>
      </button>)}
      <button type="button" tabIndex={-1} role="option" id={'plugin-'+matches.length} aria-selected={index===matches.length}
        onMouseMove={()=>select(matches.length)} onClick={()=>choose()}><Settings2 size={16}/>Manage plugins</button>
    </div>,document.body)
  return {panel,key,check,close,props:{'aria-autocomplete':'list' as const,
    'aria-controls':token?'plugin-options':undefined,'aria-activedescendant':token?'plugin-'+index:undefined}}
}
