'use client'
import {useEffect,useState} from 'react'
import {useStore} from '@/store'
import {compose} from './Reading'
import {toast} from './Refined'
type Request={input:string;chatId:string}
type Step={message:string;index?:number;total?:number;log?:string[]}
export function TaskDock(){
 const active=useStore(s=>s.activeId)
 const [task,start]=useState<Request>()
 const [state,update]=useState<Step>()
 const [paused,pause]=useState(false)
 const [running,run]=useState(false)
 useEffect(()=>{
   const begin=(e:Event)=>{start((e as CustomEvent<Request>).detail);run(true);pause(false);update(undefined)}
   const end=()=>{run(false);pause(false)}
   window.addEventListener('x1-task-dock',begin)
   window.addEventListener('x1-task-done',end)
   return ()=>{window.removeEventListener('x1-task-dock',begin);window.removeEventListener('x1-task-done',end)}
 },[])
 useEffect(()=>{if(running&&window.yuri?.onTask)return window.yuri.onTask(update)},[running])
 useEffect(()=>{
   if(!running&&task&&task.chatId!==active)start(undefined)
 },[task,active,running])
 if(!task||(!running&&task.chatId!==active))return null
 const here=task.chatId===active
 return <section className="ref-console" aria-label="Napolean task">
 <header><strong>Napolean</strong>
 {running?<>{!!state?.total&&<button onClick={async()=>{
    const ok=await window.yuri?.pauseTask(!paused).catch(()=>undefined)
    if(typeof ok!=='boolean'||(!paused&&!ok)){toast('Pause is available between supported PC steps.');return}
    pause(ok)
 }}>{paused?'Resume':'Pause'}</button>}
 <button onClick={()=>void window.yuri?.cancelNapolean?.()}>Stop</button></>:<>
 <button onClick={()=>{compose(task.input);start(undefined)}}>Edit and retry</button>
 <button onClick={()=>start(undefined)}>Dismiss</button></>}
 </header>
 {running?<><p role="status">{!here?'Task running in another chat':paused?'Pausing after current step':state?.message||'Checking the request and required access…'}</p>
 {here&&!!state?.total&&<progress max={state.total} value={state.index||0}/>}
 {here&&!!state?.log?.length&&<ol className="ref-timeline">{state.log.slice(-6).map((step,i)=><li key={i}>{step}</li>)}</ol>}</>:<p>Check the result in your chat before starting another task.</p>}
 </section>
}
