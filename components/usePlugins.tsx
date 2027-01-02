'use client'
import {useStore} from '@/store'
import {rememberTool} from '@/lib/refined'
import {useEffect,useLayoutEffect,useRef,useState,type RefObject,type KeyboardEvent} from 'react'
import {createPortal} from 'react-dom'
import {Monitor,Puzzle,Settings2,Sparkles,Terminal} from 'lucide-react'
import {commands,type Plugin} from '@/lib/commands'
import {useDesk} from '@/lib/workspace'

export function mentionAt(value:string,caret:number) {
  const match=value.slice(0,caret).match(/^\s*\/((?:plugin:)?[\w-]*)$/)
  if (!match) return null
  const end=caret+(value.slice(caret).match(/^[\w:-]*/)?.[0].length||0)
  return {start:caret-match[1].length-1,end,filter:match[1].toLowerCase()}
}

export function usePlugins(ref:RefObject<HTMLTextAreaElement|null>){
  const [plugins,setPlugins]=useState<Plugin[]>([])
  const [token,setToken]=useState<ReturnType<typeof mentionAt>>(null)
  const [highlight,select]=useState(0)
  const [style,position]=useState<React.CSSProperties>({})
  const menu=useRef<HTMLDivElement>(null)
  const skills=useDesk(state=>state.skills)
  const desktop=typeof window!=='undefined' && !!window.yuri
  const matches=token?commands(plugins,skills,desktop&&!!window.yuri?.napolean,desktop,token.filter):[]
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
    if(!el || el.selectionStart!==el.selectionEnd)return close()
    setToken(mentionAt(el.value,el.selectionStart))
    select(0)
  }
  useLayoutEffect(()=>{
    if(!token)return
    function update(){
      const el=ref.current
      if(!el)return
      const box=el.getBoundingClientRect()
      const width=Math.min(390,window.innerWidth-24)
      const above=box.top>window.innerHeight-box.bottom
      position({width,left:Math.max(12,Math.min(box.left,window.innerWidth-width-12)),
        maxHeight:Math.min(350,Math.max(90,(above?box.top:window.innerHeight-box.bottom)-22)),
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
  function choose(item?:typeof matches[number]){
    const el=ref.current
    if(!el||!token)return
    if(item){
      if(!useStore.getState().activeId?.startsWith('temp-'))rememberTool(item.id)
      const end=token.end+(el.value[token.end]===' '?1:0)
      el.setRangeText('/'+item.id+' ',token.start,end,'end')
      el.dispatchEvent(new Event('input',{bubbles:true}))
      el.focus()
      if((item.id==='api'||item.id==='local') && el.value.trim()==='/'+item.id)el.form?.requestSubmit()
    }else window.dispatchEvent(new Event('x1-plugins'))
    close()
  }
  function key(e:KeyboardEvent<HTMLTextAreaElement>){
    if(!token||e.nativeEvent.isComposing)return false
    if(e.key==='Escape')close()
    else if(e.key==='ArrowDown'||e.key==='ArrowUp')select((index+(e.key==='ArrowDown'?1:-1)+matches.length+1)%(matches.length+1))
    else if((e.key==='Enter'&&!e.shiftKey)||e.key==='Tab'){
      if(e.key==='Enter' && (token.filter==='api'||token.filter==='local') && matches[index]?.id===token.filter){close();return false}
      if(!matches.length && token.filter){close();return false}
      choose(matches[index])
    }
    else return false
    e.preventDefault()
    return true
  }
  const panel=token&&createPortal(
    <div ref={menu} className="plugin-popup" style={style} role="listbox" id="plugin-options" aria-label="Slash commands"
      onMouseDown={e=>e.preventDefault()}>
      <div className="px-3 py-1.5 text-xs text-muted-foreground">{matches.length?'Commands':'No matching commands'}</div>
      {matches.map((item,i)=><button key={item.id} type="button" tabIndex={-1} role="option" id={'plugin-'+i}
        aria-selected={i===index} onMouseMove={()=>select(i)} onClick={()=>choose(item)}>
        {item.kind==='PC'?<Monitor size={17}/>:item.kind==='Plugin'?<Puzzle size={16}/>:item.kind==='Skill'?<Sparkles size={16}/>:<Terminal size={16}/>}<span className="min-w-0"><strong>/{item.id}</strong>
        <small>{item.name} · {item.hint}</small></span>
        <span className="ml-auto text-xs text-muted-foreground">{item.kind}</span>
      </button>)}
      <button type="button" tabIndex={-1} role="option" id={'plugin-'+matches.length} aria-selected={index===matches.length}
        onMouseMove={()=>select(matches.length)} onClick={()=>choose()}><Settings2 size={16}/>Manage plugins</button>
    </div>,document.body)
  return {panel,key,check,close,props:{'aria-autocomplete':'list' as const,
    'aria-controls':token?'plugin-options':undefined,'aria-activedescendant':token?'plugin-'+index:undefined}}
}
