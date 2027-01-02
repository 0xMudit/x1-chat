'use client'
import {useState,useEffect} from 'react'
import {useStore} from '@/store'
import {useDesk} from '@/lib/workspace'
import {palettes,useLook,setLook,loadLook,daylight,hsl,readableInk} from '@/lib/refined'
import {Check,Sunrise,PanelLeft,RotateCcw} from 'lucide-react'
import {createPortal} from 'react-dom'

export function AppearanceSync(){
 const look=useLook()
 const theme=useStore(s=>s.theme)
 const calm=useDesk(s=>s.calm)
 const [ready,start]=useState(false)
 useEffect(()=>{loadLook();start(true)},[])
 useEffect(()=>{
  if(!ready)return
  const root=document.documentElement
  Object.assign(root.dataset,{palette:theme==='light'?'Paper':look.dark,density:look.density,type:look.type,wall:look.wall,layout:look.layout,still:String(calm)})
  root.style.setProperty('--reading',look.width+'px')
  root.style.setProperty('--rail',look.rail+'px')
  for(const name of ['--primary','--ring','--primary-foreground']){
   if(look.tint)root.style.setProperty(name,name==='--primary-foreground'?readableInk(look.tint):hsl(look.tint))
   else root.style.removeProperty(name)
  }
  if(!look.auto||look.day===look.night)return
  function apply(){
    const s=useStore.getState()
    if((s.theme==='light')!==daylight(new Date().getHours(),look.day,look.night))s.toggleTheme()
  }
  apply()
  const clock=setInterval(apply,30000)
  return ()=>clearInterval(clock)
 },[theme,look,calm,ready])
 return null
}

export function Design(){
 const p=useLook(), theme=useStore(s=>s.theme)
 return <section className="ref-design">
 <h3>Color theme</h3>
 <div className="ref-presets">{palettes.map((name,i)=>{
 const active=theme==='light'?i===2:p.dark===name
 return <button key={name} aria-pressed={active} onClick={()=>{
   setLook({auto:false,...(i!==2?{dark:name}:{})})
   if((theme==='light')!==(i===2))useStore.getState().toggleTheme()
 }}><span className="ref-swatch" data-palette={name}><PanelLeft size={14}/><Sunrise size={24}/></span>{name}{active&&<Check size={14}/>}</button>})}</div>
 <div className="ref-fields">
 <label>Display name<input maxLength={36} placeholder="Optional" value={p.name} onChange={e=>setLook({name:e.target.value})}/></label>
 {([['layout','Home',['Balanced','Focus','Essentials']],['density','Spacing',['Compact','Comfortable','Spacious']],['type','Font',['System','Segoe UI','Georgia','Consolas']],['wall','Background',['Dawn','Plain','Dots','Grid']]] as const).map(([key,title,list])=>
 <label key={key}>{title}<select value={p[key]} onChange={e=>setLook({[key]:e.target.value})}>{list.map(x=><option key={x}>{x}</option>)}</select></label>)}
 <label>Reading width · {p.width}px<input type="range" min="620" max="1240" step="4" value={p.width} onChange={e=>setLook({width:+e.target.value})}/></label>
 <label>Custom accent<span className="flex items-center gap-2"><input type="color" value={p.tint||'#ee9066'} onChange={e=>setLook({tint:e.target.value})}/><button type="button" title="Restore preset accent" onClick={()=>setLook({tint:''})}><RotateCcw size={16}/></button></span></label>
 <label><span><input type="checkbox" checked={p.auto} onChange={e=>setLook({auto:e.target.checked})}/> Schedule light and dark</span></label>
 {p.auto&&(['day','night'] as const).map(k=><label key={k}>{k==='day'?'Use Paper at':'Use '+p.dark+' at'}<select value={p[k]} onChange={e=>setLook({[k]:+e.target.value})}>{Array.from({length:24},(_,h)=><option key={h} value={h}>{String(h).padStart(2,'0')}:00</option>)}</select></label>)}
 </div>
 {p.auto&&p.day===p.night&&<p role="alert">Choose different start times to enable scheduling.</p>}
 <p className="pref-help">Essentials shows just the composer. Focus hides quick starts. Appearance stays on this PC.</p>
 </section>
}

export function Resize({panel=false}:{panel?:boolean}){
 const key=panel?'panel':'rail', min=panel?320:220,max=panel?840:410
 const width=useLook(s=>s[key])
 const move=(x:number)=>useLook.setState({[key]:Math.max(min,Math.min(max,Math.round(x)))})
 return <div className={'ref-resize '+(panel?'ref-panel-edge':'')} tabIndex={0} role="separator" aria-orientation="vertical" aria-label={panel?'Resize workspace':'Resize sidebar'} aria-valuemin={min} aria-valuemax={max} aria-valuenow={width}
 onDoubleClick={()=>setLook({[key]:panel?440:258})}
 onPointerDown={e=>e.currentTarget.setPointerCapture(e.pointerId)}
 onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))move(panel?innerWidth-e.clientX:e.clientX)}}
 onLostPointerCapture={()=>setLook({})}
 onKeyDown={e=>{if(['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();move(width+(e.key==='ArrowRight'?12:-12)*(panel?-1:1));setLook({})}}}/>
}

export function Toast(){
 const [notice,set]=useState<{label:string;undo?:()=>void}>()
 useEffect(()=>{
  const fn=(event:Event)=>set((event as CustomEvent).detail)
  window.addEventListener('x1-toast',fn)
  return ()=>window.removeEventListener('x1-toast',fn)
 },[])
 useEffect(()=>{if(notice){const id=setTimeout(()=>set(undefined),7000);return ()=>clearTimeout(id)}},[notice])
 return notice?createPortal(<div className="ref-toast" role="status">{notice.label}{notice.undo&&<button onClick={()=>{notice.undo?.();set(undefined)}}>Undo</button>}</div>,document.body):null
}
export function toast(label:string,undo?:()=>void){
 window.dispatchEvent(new CustomEvent('x1-toast',{detail:{label,undo}}))
}
