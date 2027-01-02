'use client'
import {useLayoutEffect,useMemo,useRef,useState,type RefObject,type KeyboardEvent,type CSSProperties} from 'react'
import {createPortal} from 'react-dom'
import {ArrowUpLeft,History,Search,Sparkles} from 'lucide-react'
import {useStore} from '@/store'
import {useDesk} from '@/lib/workspace'
import {sameScope} from '@/lib/memory'
import {predict} from '@/lib/predictions'

export function usePredictions(ref:RefObject<HTMLTextAreaElement|null>, online:boolean, temporary:boolean, blocked:boolean){
  const desk=useDesk()
  const {suggestions,memoryOn,learnSuggestions,promptHistory,folders}=desk
  const chat=useStore(s=>s.activeId)
  const pending=useStore(s=>s.pendingCategory)
  const category=chat?folders[chat]:pending
  const [query,setQuery]=useState('')
  const [selected,select]=useState(-1)
  const [style,position]=useState<CSSProperties>({})
  const list=useRef<HTMLDivElement>(null)
  const personalized=memoryOn && learnSuggestions && !temporary
  const items=useMemo(()=>suggestions && !blocked && query
    ? predict(query,online,personalized?promptHistory.filter(p=>sameScope(desk,p.chat,category)):[],{chat:chat||undefined,category,folders}) : [],
    [suggestions,blocked,query,online,personalized,promptHistory,chat,category,folders,desk])
  const visible=!!items.length
  const active=selected<items.length ? selected : -1
  function close(){setQuery('');select(-1)}
  function check(){
    const el=ref.current
    if(!el || document.activeElement!==el || el.selectionStart!==el.value.length || el.selectionEnd!==el.value.length)return close()
    setQuery(el.value)
    select(-1)
  }
  useLayoutEffect(()=>{
    if(!visible)return
    function update(){
      const rect=ref.current?.closest('.prompt-box')?.getBoundingClientRect()
      if(!rect)return
      const width=Math.min(rect.width,innerWidth-24)
      const above=rect.top>innerHeight-rect.bottom
      position({width,left:Math.max(12,Math.min(rect.left,innerWidth-width-12)),
        maxHeight:Math.min(260,Math.max(80,(above?rect.top:innerHeight-rect.bottom)-20)),
        ...(above?{bottom:innerHeight-rect.top+8}:{top:rect.bottom+8})})
    }
    update()
    const observer=new ResizeObserver(update)
    if(ref.current?.parentElement)observer.observe(ref.current.parentElement)
    window.addEventListener('resize',update)
    window.addEventListener('scroll',update,true)
    return ()=>{observer.disconnect();window.removeEventListener('resize',update);window.removeEventListener('scroll',update,true)}
  },[visible,ref])
  useLayoutEffect(()=>{
    if(visible && active!==-1)list.current?.querySelector('[aria-selected=true]')?.scrollIntoView({block:'nearest'})
  },[visible,active])
  function choose(index:number){
    const el=ref.current
    if(!el || !items[index] || el.value!==query || el.selectionStart!==query.length)return close()
    el.setRangeText(items[index].text.slice(query.length),query.length,query.length,'end')
    el.dispatchEvent(new Event('input',{bubbles:true}))
    el.focus()
    close()
  }
  function key(e:KeyboardEvent<HTMLTextAreaElement>){
    if(!visible || e.nativeEvent.isComposing)return false
    if(e.shiftKey || e.ctrlKey || e.metaKey || e.altKey){close();return false}
    if(e.key==='Escape')close()
    else if(e.key==='ArrowDown')select((active+1)%items.length)
    else if(e.key==='ArrowUp')select(active<=0?items.length-1:active-1)
    else if(e.key==='Tab' || (active>=0 && e.key==='Enter'))choose(Math.max(0,active))
    else {if(['ArrowLeft','ArrowRight','Home','End','Enter'].includes(e.key))close();return false}
    e.preventDefault()
    e.stopPropagation()
    return true
  }
  const panel=visible && createPortal(
    <div className="plugin-popup prompt-predictions" ref={list} style={style} id="prompt-options"
      role="listbox" aria-label="Prompt suggestions" onMouseDown={e=>e.preventDefault()}>
      <div aria-hidden="true" className="ref-ghost"><span>{query}</span>{items[Math.max(0,active)]?.text.slice(query.length)}</div>
      <div className="prediction-heading">Suggestions <span><kbd>Tab</kbd> Complete</span></div>
      {items.map(({text,recent,label},i)=>{
        const Icon=recent?History:online?Search:Sparkles
        return <button key={text} type="button" role="option" aria-selected={active===i} id={'prompt-option-'+i}
          tabIndex={-1} onClick={()=>choose(i)} title={text}>
          <Icon size={16} aria-hidden/>
          <span className="min-w-0 flex-1 truncate">{query}<b>{text.slice(query.length)}</b></span>
          {recent && <small>{label}</small>}<ArrowUpLeft size={16} aria-hidden/>
        </button>
      })}
    </div>,document.body)
  return {key,close,check,panel,props:visible?{'aria-controls':'prompt-options',
    'aria-activedescendant':active>=0?'prompt-option-'+active:undefined}:{}}
}
