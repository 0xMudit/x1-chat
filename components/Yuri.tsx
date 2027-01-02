'use client'
import {plan as napoleanPlan} from '@/desktop/napolean-plan.cjs'
import {localAnswer} from '@/lib/local-answer'
import {correction,addRequest} from '@/lib/yuri-review'
import { PluginResult } from './PluginResult'
import {summarizeBrief} from '@/lib/brief'
import {lookup,lookupRequest,providers} from '@/lib/online'
import { requestText,confirmAction } from '@/lib/dialogs'

import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {isBrowserRequest} from '@/lib/web-task'
import {downloadText} from '@/lib/utils'
import {Workflows} from './Workflows'
import {VoiceTools} from './VoiceTools'
import {useDesk,saveDesk} from '@/lib/workspace'
import {quiet,say,chime} from '@/lib/voice'
import { ArrowUp, AudioLines, Layers, Mic, Monitor, RefreshCw, Square, Volume2, VolumeX } from 'lucide-react'
import Image from 'next/image'
import { Button } from '@/components/ui/button'
import { useStore } from '@/store'
import { ask, readPlan, type Step, type Target, type DesktopPrefs, type SharedApp, type Turn, type View } from './yuri-model'

const phases = {
  waiting:'Waiting for your wake phrase', waking:'Starting wake listener…', idle:'Tap to talk', starting:'Getting the microphone ready…', listening:'Listening…',
  working:'Working…', answering:'Thinking…', talking:'Speaking…', reading:'Reading window…',
  planning:'Preparing steps…', approval:'Waiting for approval…', running:'Running step',
}

export function Yuri({home=false}:{home?:boolean}) {
  const [triggerSlot,setTriggerSlot]=useState<HTMLElement|null>(null)
  const activeId=useStore(s=>s.activeId)
  useEffect(()=>{
    // The composer remounts when a conversation starts or the user switches chats.
    setTriggerSlot(document.getElementById('yuri-slot'))
  },[home,activeId])
  const desk=useDesk()
  const [remaining,setRemaining]=useState(0)
  useEffect(()=>{void window.yuri?.device(desk.device)},[desk.device])
  const [enabled,setEnabled]=useState(false)
  const [panel,setPanel]=useState<HTMLElement|null>(null)
  const [open,setOpen]=useState(false)
  const [phase,setPhase]=useState<keyof typeof phases>('idle')
  const [input,setInput]=useState('')
  const [reply,setReply]=useState('')
  const [request,setRequest]=useState('')
  const [sound,setSound]=useState(true)
  const [hint,setHint]=useState('')
  const [prefs,setPrefs]=useState<DesktopPrefs>()
  const [wakeMode,setWakeMode]=useState(false)
  const [activation,setActivation]=useState<'prompt'|'voice'>()
  const [live,setLive]=useState(false)
  const [review,setReview]=useState(false)
  const [windows,setWindows]=useState<Target[]|null>(null)
  const [apps,setApps]=useState<SharedApp[]>([])
  const [multi,setMulti]=useState(false)
  const [readOnly,restrict]=useState<string[]>([])
  const [extracted,extract]=useState('')
  const [chosen,setChosen]=useState<string[]>([])
  const [webResult,setWebResult]=useState('')
  const [webStatus,setWebStatus]=useState('')
  useEffect(()=>window.yuri?.onWeb(s=>setWebStatus(s.finished?'':(s.total?s.index+' / '+s.total+' · ':'')+s.message)),[])
  const [lastTask,setLastTask]=useState('')
  const [resumable,setResumable]=useState(false)
  const [taskLog,setTaskLog]=useState<string[]>([])
  const [meter,advance]=useState({index:0,total:0})
  const [taskStatus,setTaskStatus]=useState('')
  const [taskPaused,setTaskPaused]=useState(false)
  const [taskRunning,setTaskRunning]=useState(false)
  const [pending,queue]=useState<string[]>([])
  const [batchResults,batch]=useState<string[]>([])
  const [dictation,transcribe]=useState('')
  const started=useRef(0)
  const [heardLog,keep]=useState<string[]>([])
  useEffect(()=>keep([]),[activeId])
  const [recent,setRecent]=useState<string[]>([])
  function record(kind:string,summary:string){
    if(activeId?.startsWith('temp-'))return
    const stamp=new Date().toLocaleTimeString()
    const elapsed=Math.max(0,performance.now()-started.current)/1000
    setRecent(items=>[stamp+' · '+kind+' · '+summary+' · '+elapsed.toFixed(1)+' s',...items].slice(0,20))
  }
  const [view,setView]=useState<View>()
  useEffect(()=>{extract('')},[view])
  const [steps,setSteps]=useState<Step[]>()
  const [progress,setProgress]=useState(0)
  const history=useRef<Turn[]>([])
  const active=useRef(0)
  const followUntil=useRef(0)
  const controller=useRef<AbortController|null>(null)
  const soundEnabled=useRef(true)
  const [drafting,setDrafting]=useState(false)
  useEffect(()=>{if(!live&&!view&&!apps.length){setRemaining(0);return}const update=()=>void window.yuri?.remaining().then(setRemaining);update();const timer=setInterval(update,1000);return ()=>clearInterval(timer)},[live,view,apps])
  const busy=phase !== 'idle'

  const stop=useCallback((message='')=>{
    quiet()
    active.current++
    controller.current?.abort()
    void window.yuri?.stop().catch(()=>{})
    setWakeMode(false)
    setActivation(undefined)
    setDrafting(false)
    followUntil.current=0
    history.current=[]
    queue([])
    batch([])
    transcribe('')
    setWebResult('')
    setWebStatus('')
    setApps([])
    setChosen([])
    setTaskLog([])
    setResumable(false)
    setLastTask('')
    setTaskStatus('')
    setTaskRunning(false)
    setTaskPaused(false)
    setPhase('idle')
    setLive(false)
    setWindows(null)
    setView(undefined)
    setSteps(undefined)
    setReview(false)
    setInput('')
    setRequest('')
    setReply('')
    setHint(message)
  },[])

  useEffect(()=>{
    if(!window.yuri) return
    setEnabled(true)
    const off=window.yuri.onReady(()=>setPhase(v=>v==='starting'?'listening':v==='waking'?'waiting':v))
    const end=window.yuri.onEnd(()=>stop('Yuri stopped.'))
    const task=window.yuri.onTask(state=>{
      advance({index:state.index||0,total:state.total||0})
      setTaskStatus((state.total?state.index+' / '+state.total+' · ':'')+state.message)
      if(state.log)setTaskLog(state.log)
    })
    const progress=window.yuri.onProgress(i=>{setPhase('running');setProgress(i+1)})
    return ()=>{off();end();progress();task();stop()}
  },[stop])
  useEffect(()=>{
    if(!enabled)return
    const reload=()=>void window.yuri?.desktop().then(setPrefs).catch(()=>{})
    reload()
    window.addEventListener('focus',reload)
    const off=window.yuri?.onActivate(mode=>{
      if(document.querySelector('[role="dialog"]:not([data-yuri-panel]),[role="alertdialog"]'))return
      setOpen(true)
      setActivation(mode)
    })
    return ()=>{off?.();window.removeEventListener('focus',reload)}
  },[enabled])
  useEffect(()=>{
    if(prefs&&!prefs.unavailable.includes('Ctrl+Shift+Y'))return
    function shortcut(e:KeyboardEvent) {
      if (e.ctrlKey && e.shiftKey && e.code==='KeyY' && !e.repeat) {
        e.preventDefault()
        if(open) { stop(); setOpen(false) }
        else if(!document.querySelector('[role="dialog"],[role="alertdialog"]')) setOpen(true)
      }
    }
    window.addEventListener('keydown',shortcut)
    return ()=>window.removeEventListener('keydown',shortcut)
  },[open,stop,prefs])
  useEffect(()=>{
    if(live || (phase!=='listening' && phase!=='starting')) return
    const blur=()=>stop()
    window.addEventListener('blur',blur)
    return ()=>window.removeEventListener('blur',blur)
  },[phase,live,stop])

  type Mode='wake'|'request'|'live'|'choose'|'scan'|'execute'|'multi'|'start'|'dock'
  async function handle(typed?:string,mode:Mode='request') {
    const api=window.yuri
    if(!api || (busy && mode!=='dock')) return
    let followQuestion=false
    started.current=performance.now()
    const turn=++active.current
    const current=()=>turn===active.current
    const abort=new AbortController()
    controller.current=abort
    setOpen(true)
    setPhase('working')
    setHint('')
    const read=async(token?:string)=>{
      setPhase('reading')
      const result=await api.scan(token)
      if(!current()) throw Error('Stopped.')
      if('error' in result) {stop(result.error);throw Error(result.error)}
      setView(result)
      setWindows(null)
      return result
    }
    const respond=async(message:string)=>{
      if(!current()) return
      setReply(message)
      if(soundEnabled.current && message) {
        setPhase('talking')
        const spoken=await say(message,live)
        if(current() && !spoken) setHint('Voice playback is unavailable. Check Windows speech settings.')
      }
    }
    try {
      if(mode==='dock'){await api.interrupt();if(!current())return}
      if(mode==='live'||mode==='wake') {
        const result=await api.continuous()
        if(!current()) return
        if('error' in result) throw Error(result.error)
        setWakeMode(mode==='wake')
        setLive(true)
        return
      }

      if(mode==='start'){
        setPhase('approval')
        const result=await api.startTasks(chosen,readOnly)
        if(!current())return
        if('error' in result)throw Error(result.error)
        setResumable(false)
        setApps(result.apps)
        setWindows(null)
        setChosen([])
        setInput('')
        setLive(true)
        setReply('Listening for a task. Say “stop Yuri” to end the session.')
        return
      }
      if(mode==='choose'||mode==='multi') {
        restrict([]);extract('')
        setMulti(mode==='multi')
        setChosen([])
        const result=await api.windows()
        if(!current()) return
        if('error' in result) throw Error(result.error)
        setWindows(result.windows)
        return
      }
      if(mode==='scan') {await read(typed);return}
      if(mode==='execute' && view && steps) {
        setPhase('approval')
        const result=await api.execute(view.id,steps)
        if(!current()) return
        setSteps(undefined)
        if('error' in result) {stop('Task stopped. Check for partial changes. '+result.error);return}
        if(result.cancelled) {setHint('Cancelled.');return}
        await respond('Sent '+result.completed+' steps. Check the result in your window.')
        return
      }

      let text=typed?.trim()
      let uncertain=false
      if(!text) {
        if(wakeMode && live && Date.now()>=followUntil.current){
          setHint('')
          setPhase('waking')
          const event=await api.wake(desk.wakePhrase)
          if(!current())return
          if(event.error||event.stop){stop(event.error||'Stopped.');return}
          if(!event.awake)return
          chime()
          text=event.command
        }
        if(!text)setPhase('starting')
        const followingWake=wakeMode&&live&&Date.now()<followUntil.current
        followUntil.current=0
        const heard=text?{text,review:false,error:undefined}:await api.listen()
        if(!current()) return
        if(heard.error) {stop(heard.error);return}
        if(!heard.text) {if(!live)setHint('I didn’t hear anything. Try again.');return}
        text=heard.text
        followQuestion=followingWake
        uncertain=!!heard.review
      }
      const command=text.trim().replace(/^(?:hey )?yuri[ ,]+/i,'').replace(/^(?:please |can you |could you )/i,'')
      if(/^(?:stop(?: listening| yuri| sharing| task)?|cancel(?: task)?)[.!?]*$/i.test(command)) {stop('Stopped.');return}
      const revised=correction(request,command)
      if(revised){
        setReview(true);setInput(revised.slice(0,1000));setHint('Review your correction before sending. Earlier actions are unchanged.')
        return
      }
      const dictated=/^(?:dictate|start dictation)[,: ]+(.+)/i.exec(command)
      if(dictated){
        transcribe(old=>(old?old+' ':'')+dictated[1].trim())
        setReview(true);setHint('Check your dictation. Copy it or continue listening when ready.')
        return
      }
      if(!typed&&!activeId?.startsWith('temp-')&&text&&!dictated)keep(old=>[text,...old].slice(0,10))
      setRequest(text)
      setReply('')
      setWebResult('')
      if(followQuestion){
        if(uncertain){setHint('I missed that follow-up. Say the wake phrase to try again.');return}
        setPhase('answering')
        const answer=await ask(text,abort.signal,history.current)
        if(!current())return
        history.current=[...history.current.slice(-8),{role:'user',content:text},{role:'assistant',content:answer}]
        await respond(answer)
        if(current()&&live&&desk.followWake){followUntil.current=Date.now()+1000*([5,9,20,45].includes(desk.followSeconds)?desk.followSeconds:9);setHint('Listening for a local follow-up…')}
        return
      }
      if(uncertain) {
        setReview(true)
        setInput(text)
        setHint('Check what I heard, then press Enter to continue.')
        return
      }
      setReview(false)
      setInput('')
      setPhase('working')

      if(api.napolean && (!apps.length || /^(?:hey )?\/?napole[ao]n\b/i.test(command)) && napoleanPlan(text)){
        setHint('Napolean is working…')
        const result=await api.napolean(text)
        if(!current())return
        setWebResult(result.content||'')
        await respond(result.reply)
        return
      }
      const research=lookupRequest(text)
      if(!apps.length&&research?.kind==='research'){
        if(research.query.length>240)throw Error('Use a shorter research topic.')
        if(!await confirmAction('Research with '+providers.research+'?', 'Research', {kind:'search',label:'Deep research',detail:research.query,note:'Only your research topic is shared.'},abort.signal))return
        const brief=await summarizeBrief(research.query,await lookup(research,abort.signal),abort.signal)
        if(!current())return
        record('Research','Draft ready')
        setWebResult(brief)
        await respond('Your research brief is ready. Review the linked sources.')
        return
      }
      if(!apps.length && api.toolRequest){
        const result=await api.toolRequest(text)
        if(!current())return
        if(result){
          record('Connected tool',/confirmed delivery|returned a result|^Opened/.test(result.reply)?'Completed':'Check result')
          setWebResult(result.content||'')
          await respond(result.reply)
          return
        }
      }
      if(!apps.length&&isBrowserRequest(text)){
        const browser=await api.webTask(text)
        if(!current())return
        if(browser){
          record('Browser',browser.log?.length?browser.log.length+' recorded steps':'Request handled')
          setWebResult(browser.content||browser.log?.join('\n')||'')
          await respond(browser.reply)
          return
        }
      }
      if(apps.length && /^(?:resume (?:the )?task|task\b|automate\b|help me\b|switch to (?!light mode|dark mode)|focus |use |go to |in |on |using |open (?:calculator|notepad|app |window )|launch (?:calculator|notepad)|copy |paste|describe |summarize |what(?:'s| is) (?:on|in) (?:app|window)|read |click |press |hit |select |move |wait |enter |fill |write |type |put |draft |transfer |take .+ from |i (?:want|would like) )/i.test(command)){
        setLastTask('')
        setTaskLog([])
        setTaskStatus('Checking shared apps…')
        setResumable(false)
        setTaskRunning(true)
        setTaskPaused(false)
        const result=await api.task(text).finally(()=>{setTaskRunning(false);setTaskPaused(false)})
        if(!current())return
        record('Shared apps',('error' in result?'Stopped · ':'Finished · ')+(result.log?.length||0)+' steps')
        setTaskStatus('')
        setTaskLog(result.log||[])
        if('error' in result)setTaskStatus('Blocked · review completed steps before retrying')
        if('error' in result){
          setResumable(!!result.resumable)
          if(result.resumable)setTaskStatus('Paused before a new action · review the window')
          await respond(result.error)
          return
        }
        setLastTask(text)
        await respond(result.reply)
        return
      }
      const task=/^(?:task\b|automate\b|help me\b|fill\b)/i.test(command)
      if(task || /^(?:click|press|select|hit|type|enter|put|write|move (?:the (?:mouse|pointer) )?to|point (?:at|to))\b/i.test(command)) {
        if(!view) throw Error('Share a window first, then repeat the task.')
        const fresh=await read()
        const parsed=await api.parse(text,fresh.controls)
        if(!current())return
        if('error' in parsed) throw Error(parsed.error)
        let plan=parsed.steps
        if(!plan) {
          if(!task)throw Error('Try “click Message then type hello then click Apply”.')
          setPhase('planning')
          plan=readPlan(await ask(text,abort.signal,[],fresh,true),fresh.controls,text)
        }
        if(!current()) return
        setSteps(plan)
        await respond('Review the proposed steps in X1 Chat.')
        return
      }
      const nav=command.toLowerCase().replace(/[.!?]+$/,'')
      if(['go back','go forward','next tab','previous tab','scroll down','scroll up'].includes(nav)){
        const result=await api.browse(nav)
        if(!current())return
        if('error' in result)throw Error(result.error)
        if(result.ok&&!nav.startsWith('scroll'))setView(undefined)
        await respond(!result.ok?'Cancelled.':nav.startsWith('scroll')?'Scroll requested.':'Navigation requested. Share the new page to continue.')
        return
      }
      const action=await api.run(text)
      if(!current()) return
      if(action.theme && action.theme!==useStore.getState().theme) useStore.getState().toggleTheme()
      let result=action.reply || ''
      if(action.question || action.screen) {
        if(!view && (action.screen || /\b(?:my screen|this window|on screen)\b/i.test(text)))
          throw Error('Choose Share window so I can see it.')
        const fresh=view?await read():undefined
        setPhase('answering')
        result=await ask(text,abort.signal,history.current,fresh)
        if(!current())return
        history.current=[...history.current.slice(-8),{role:'user',content:text},{role:'assistant',content:result}]
      }
      await respond(result)
      if(current()&&live&&wakeMode&&desk.followWake&&action.question&&!view&&!apps.length){
        followUntil.current=Date.now()+1000*([5,9,20,45].includes(desk.followSeconds)?desk.followSeconds:9)
        setHint('Listening for a local follow-up…')
      }
    } catch(e) {
      if(current()) {
        const message=e instanceof Error?e.message:'Try a shorter request.'
        if(mode==='execute' || mode==='live'||mode==='wake') stop(message)
        else {setHint(message);if(live)setReview(true)}
      }
    } finally {
      if(current()) setPhase('idle')
    }
  }
  async function answerQueue(){
    if(!pending.length||busy||live||input||steps||windows||apps.length)return
    const turn=++active.current
    const abort=new AbortController()
    controller.current=abort
    setPhase('answering');batch([]);setHint('')
    started.current=performance.now()
    try{
      for(const [i,text] of pending.entries()){
        setHint('Local answer '+(i+1)+' of '+pending.length)
        const result=await localAnswer(useStore.getState().selectedModel,text,abort.signal)
        if(turn!==active.current||abort.signal.aborted)return
        batch(rows=>[...rows,text+'\n\n'+result])
        queue(items=>items.filter(v=>v!==text))
      }
      record('Local answers',pending.length+' finished')
      setHint('Queue completed on this PC.')
    }catch{if(turn===active.current)setHint('Local answer stopped. Unfinished requests are still in the queue.')}
    finally{if(turn===active.current)setPhase('idle')}
  }
  const waiting=phase==='waking'||phase==='waiting'
  const interactive=phase==='idle'||phase==='listening'||phase==='starting'||waiting
  const dock=useRef<(text:string)=>boolean>(()=>false)
  const draft=useRef<(active:boolean)=>void>(()=>{})
  useEffect(()=>{
    dock.current=text=>{
      if(!interactive||steps||windows||review)return false
      void handle(text,'dock')
      return true
    }
    draft.current=value=>{
      setDrafting(value)
      if(value && (waiting||phase==='listening'||phase==='starting')){
        active.current++
        setPhase('idle')
        void window.yuri?.interrupt()
      }
    }
  })
  useEffect(()=>window.yuri?.onDock(text=>dock.current(text),enabled=>{
    if(!enabled){active.current++;setPhase('idle')}
    setWakeMode(false)
    setLive(enabled)
  },value=>draft.current(value)),[])
  useEffect(()=>{
    if(!open && !panel && !live)return
    const message=webStatus||taskStatus||hint||((interactive||phase==='talking') && reply)
      ||(phase==='idle'&&!live?'Type a request or start voice.':phases[phase])
    const voice=drafting?'Paused':waiting?desk.wakePhrase:phase==='listening'?'Listening':phase==='starting'?'Warming up':''
    void window.yuri?.dockStatus({voice,message,locked:!interactive||!!steps||!!windows||review,review:review||!!steps})
  },[open,panel,phase,reply,hint,steps,windows,review,interactive,taskStatus,webStatus,live,drafting,waiting,desk.wakePhrase])
  const listen=useRef(()=>{})
  useEffect(()=>{listen.current=()=>void handle()})
  useEffect(()=>{
    if(!live || drafting || busy || review || steps || windows || input) return
    const timer=setTimeout(()=>listen.current(),300)
    return ()=>clearTimeout(timer)
  },[open,live,drafting,busy,review,steps,windows,input])

  useEffect(()=>{
    if(!activation||!open)return
    setActivation(undefined)
    if(activation==='voice' && !busy && !live && !windows && !review && !steps && !input)listen.current()
    else document.querySelector<HTMLInputElement>('[aria-label="Request for Yuri"]')?.focus()
  },[activation,open,busy,live,windows,review,steps,input])
  useEffect(()=>{
    const sync=()=>setPanel(document.getElementById('yuri-settings'))
    sync()
    window.addEventListener('x1-yuri-settings',sync)
    return ()=>window.removeEventListener('x1-yuri-settings',sync)
  },[])
  useEffect(()=>{
    if(!open)return
    const escape=(e:KeyboardEvent)=>{
      if(e.key==='Escape' && !document.querySelector('[role="dialog"],[role="alertdialog"]')){
        stop()
        setOpen(false)
      }
    }
    window.addEventListener('keydown',escape)
    return ()=>window.removeEventListener('keydown',escape)
  },[open,stop])
  useEffect(()=>{
    const ready=(event:Event)=>{
      const text=(event as CustomEvent).detail
      if(typeof text!=='string'||!text||busy||live||input||(!desk.templates.includes(text)&&!desk.reminders.some(r=>r.task===text))){setHint('Finish the current request before loading another.');return}
      setInput(text);setReview(true);setOpen(true);setHint('Check the request and selected apps before running.')
    }
    window.addEventListener('x1-routine',ready)
    return ()=>window.removeEventListener('x1-routine',ready)
  },[busy,live,input,desk.templates,desk.reminders])
  if(!enabled) return null
  function pauseVoice() {
    active.current++
    void window.yuri?.pause().catch(()=>stop())
    setPhase('idle')
    setWakeMode(false)
    setLive(false)
  }
  async function recovery(op:'save'|'restore'|'forget'){
    try{
      if(op==='save'&&!await confirmAction('Keep remaining steps for 24 hours?', 'Save on this PC',{label:'Yuri',note:'Replaces any saved steps. Includes typed text and control names, encrypted on this PC. Select the same apps in order and review before resuming.'}))return
      const r=await window.yuri!.checkpoint(op)
      if('error' in r){setHint(r.error);return}
      if(op==='restore'){setResumable(true);setReview(true)}
      setHint(op==='save'?'Steps saved for 24 hours.':op==='restore'?'Review the windows and resume when ready.':'Saved steps deleted.')
    }catch{setHint('Could not access saved steps. Check Windows encryption and app access.')}
  }
  const session=busy || live || !!view || !!apps.length
  const locked=busy || !!steps || !!windows
  const inlineSlot=triggerSlot?.closest('form')?.parentElement?.querySelector('#yuri-inline')
  function toggle(){
    if(session || steps || windows){
      stop()
      setOpen(false)
      return
    }
    setOpen(true)
    setInput('')
    setReview(false)
    setReply('')
    setRequest('')
    void handle(undefined,'live')
  }
  const label=session?'Stop Yuri':'Talk to Yuri'
  const trigger=<Button type="button" variant="ghost" size="sm"
    className="yuri-trigger" aria-pressed={session}
    title={label} aria-label={label} onClick={toggle}>
    {session?<span className="ref-wave" aria-hidden="true"><i/><i/><i/><i/><i/></span>:<AudioLines size={18}/>}<span>{session?(phase==='idle'?'Stop Yuri':phases[phase]):'Talk to Yuri'}</span>
  </Button>
  return <>
    {triggerSlot && createPortal(trigger,triggerSlot)}
    {session&&!panel&&open&&createPortal(<section className="ref-live" aria-label="Yuri live controls">
     <div><span className="ref-wave"><i/><i/><i/><i/><i/></span><strong>Yuri</strong><span role="status">{phases[phase]}</span>
     {phase==='talking'&&<button onClick={()=>quiet()}>Interrupt</button>}
     <button onClick={()=>{stop();setOpen(false)}}>Stop</button></div>
     {taskStatus&&<p>{taskStatus}</p>}
     {!!meter.total&&taskStatus&&<progress aria-label="Current step" max={meter.total} value={meter.index}/>}
    </section>,document.body)}
    {inlineSlot && open && !panel && createPortal(
      <div className="mx-auto mb-2 max-w-[740px] rounded-2xl border bg-secondary/60 p-3 text-sm">
        <div className="flex items-center gap-2">
          <AudioLines size={16} className="text-primary" />
          <strong role="status" className="flex-1">{busy?(phase==='waiting'?'Say “'+desk.wakePhrase+'”':phases[phase]):review?'Check transcript':live?'Voice on':'Yuri'}</strong>
          <button type="button" className="text-xs text-muted-foreground underline" onClick={()=>window.dispatchEvent(new Event('x1-yuri'))}>Yuri settings</button>
          <button type="button" className="px-1" onClick={()=>{stop();setOpen(false)}}>{session?'Stop':'Close'}</button>
        </div>
        {phase==='talking'&&<button type="button" className="text-primary" onClick={()=>quiet()}>Interrupt reply</button>}
        {request && <p className="mt-1 truncate text-muted-foreground">{request}</p>}
        {(hint||reply||webStatus||taskStatus) && <p className="mt-1 max-h-24 overflow-auto whitespace-pre-wrap [overflow-wrap:anywhere]" aria-live="polite">{hint||webStatus||taskStatus||reply}</p>}
        {(steps||windows) && <button type="button" className="text-primary" onClick={()=>window.dispatchEvent(new Event('x1-yuri'))}>Review in Yuri settings</button>}
        {(review || (!live && !busy && !hint && !reply)) && !windows && !steps &&
          <form className="mt-2 flex items-center gap-2" onSubmit={e=>{e.preventDefault();if(input.trim())void handle(input)}}>
            <input className="min-w-0 flex-1 rounded-lg border bg-background p-2" value={input} onChange={e=>setInput(e.target.value)}
              aria-label="Request for Yuri" placeholder="Type a request…" maxLength={1000}/>
            <Button size="sm" type="submit" disabled={!input.trim()}>Run</Button>
            {live && <Button type="button" size="sm" variant="ghost" onClick={()=>{setReview(false);setHint('');setInput('')}}>Skip</Button>}
          </form>}
      </div>,inlineSlot)}
    {panel && createPortal(<div data-yuri-panel="" className="grid grid-cols-[minmax(0,1fr)] gap-3 py-4">
        <div className="flex items-center justify-between pr-8">
          <h3 className="flex items-center gap-2"><AudioLines className="text-primary" size={21}/>Yuri</h3>
          <Button variant="ghost" size="sm" className="ml-auto" disabled={!interactive||!!windows||!!steps||review||!!input||(busy&&!live)}
            onClick={async()=>{const result=await window.yuri?.background();if(result&&'error' in result)setHint(result.error)}}>
            Run in background
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label={sound?'Mute replies':'Speak replies'}
            onClick={()=>{soundEnabled.current=!sound;setSound(!sound);if(phase==='talking')quiet()}}>
            {sound?<Volume2/>:<VolumeX/>}
          </Button>
        </div>
        <div className="flex items-center gap-4 rounded-2xl bg-gradient-to-r from-primary/15 to-primary/5 p-4">
          <Button size="icon" aria-label={busy?'Stop Yuri':'Listen for a command'} disabled={!busy && (!!steps || !!windows)}
            onClick={()=>busy?stop():void handle()}
            className={'h-12 w-12 shrink-0 rounded-full ring-4 ring-primary/10 '+(phase==='listening'?'motion-safe:animate-pulse':'')}>
            {busy?<Square fill="currentColor" size={16}/>:<Mic size={21}/>}
          </Button>
          <div className="flex-1">
            <strong role="status" className="text-sm">{busy?(phase==='waiting'?'Say “'+desk.wakePhrase+'”':phases[phase]):steps?'Review task':review?'Paused':live?'Voice on':phases.idle}
              {phase==='running' && ' '+progress+' of '+steps?.length}</strong>
            <p className="text-xs">{session?'Esc stops Yuri in X1 Chat':'English · Windows speech on this PC'}</p>
          </div>
          {session && <Button size="sm" variant="outline" onClick={()=>stop('Stopped.')}>Stop all</Button>}
        </div>
        <div className="flex gap-2">
          <Button variant={live?'default':'outline'} className="flex-1 gap-2" size="sm" aria-pressed={live}
            disabled={live ? !interactive : locked||review||!!input} onClick={()=>live?pauseVoice():void handle(undefined,'live')}>
            <AudioLines size={15}/>{live?'Pause voice':'Continuous voice'}</Button>
          {!live && !apps.length && !view && <Button variant="outline" size="sm" className="flex-1" disabled={locked||review||!!input}
            onClick={()=>void handle(undefined,'wake')}>{desk.wakePhrase}</Button>}
          {!apps.length && <Button variant="outline" className="flex-1 gap-2" size="sm" disabled={!view && (locked||review||live)}
            onClick={()=>view?stop():void handle(undefined,'choose')}><Monitor size={15}/>{view?'Stop sharing':'Share window'}</Button>}
        </div>

        {!view && !windows && !apps.length && <Button size="sm" variant="secondary" disabled={locked||live||review}
          onClick={()=>void handle(undefined,'multi')}><Layers size={15}/>Hands-free tasks across apps</Button>}
        {!!apps.length && <div className="space-y-2 rounded-xl border bg-card/60 p-3 text-xs">
          <div className="flex items-center gap-2"><Layers size={15} className="text-primary"/><strong>Hands-free tasks</strong>
            <span className="ml-auto text-muted-foreground">{apps.length} shared</span></div>
          <div className="grid grid-cols-2 gap-1.5">
            {apps.map(({name,access,readOnly:limited},i)=><div key={i} className="rounded-md bg-muted px-2 py-1.5">
              {name!=='Access removed'&&<button className="float-right text-xs" disabled={!interactive} onClick={async()=>{if(await window.yuri?.remove(i+1))setApps(old=>old.map((v,n)=>n===i?{name:'Access removed',access:null}:v));else setHint('Stop the running task before removing an app.')}}>Remove</button>}
              <div title={name} className="truncate"><b className="text-primary">App {i+1}</b> · {name}{limited?' · Read only':''}</div>
              {access && <div className="text-muted-foreground">{access.controls
                ? access.controls+' controls · '+access.fields+' editable fields at start'
                : 'No Windows controls found. Try “Summarize app '+(i+1)+'”.'}</div>}
            </div>)}
          </div>
          {!!taskLog.length && <ol className="ref-timeline max-h-44 overflow-y-auto text-muted-foreground">
            {taskLog.map((line,i)=><li key={i} className="truncate">✓ {line}</li>)}
          </ol>}
          {lastTask&&lastTask.length<=500&&!/^resume /i.test(lastTask)&&!activeId?.startsWith('temp-')&&<Button size="sm" variant="outline" disabled={taskRunning} onClick={async()=>{
            if(await confirmAction('Save this task for replay?', 'Save template',{kind:'info',label:'Yuri',detail:lastTask,note:'The command text stays on this PC. Reopen it under Reusable requests and verify the app numbers before running.'})){
              saveDesk({templates:[...desk.templates.filter(t=>t!==lastTask),lastTask].slice(-20)})
              setLastTask('')
            }
          }}>Save completed command</Button>}
          {!!meter.total&&taskStatus&&<progress aria-label="Task progress" className="w-full" max={meter.total} value={meter.index}/>}
          {taskStatus && <p className="text-primary" role="status">{taskStatus}</p>}
          {!activeId?.startsWith('temp-')&&<div className="flex flex-wrap gap-2">
           <Button size="sm" variant="outline" disabled={!interactive||taskRunning} onClick={()=>void recovery(resumable?'save':'restore')}>{resumable?'Save remaining steps':'Load saved steps'}</Button>
           <Button size="sm" variant="ghost" onClick={()=>void recovery('forget')}>Forget saved steps</Button>
          </div>}
          {resumable&&!taskRunning&&<Button size="sm" variant="outline" disabled={!interactive} onClick={()=>void handle('resume task','dock')}>Review &amp; resume</Button>}
          {taskRunning && <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" onClick={async()=>setTaskPaused(!!await window.yuri?.pauseTask(!taskPaused))}>
              {taskPaused?'Resume task':'Pause task'}
            </Button>
            <Button size="sm" variant="ghost" onClick={()=>stop('Stopped.')}>Stop task</Button>
            {taskPaused&&<span role="status">Paused after the current step. The task timeout still applies.</span>}
          </div>}
        </div>}
        {windows && multi && <div className="space-y-2 rounded-xl border p-3 text-sm">
          <div className="flex items-center justify-between"><strong>Choose up to six apps</strong>
            <Button variant="ghost" size="sm" onClick={()=>setWindows(null)} disabled={busy}>Cancel</Button></div>
          <p className="text-xs text-muted-foreground">Choose in speaking order. App one is the first window you select. Keep sensitive information out of view.</p>
          <div className="max-h-48 space-y-1 overflow-y-auto">
            {[...windows,...['Notepad','Calculator'].map(name=>({token:'new:'+name,title:'Open '+name+' on request'}))].map(w=>{
              const position=chosen.indexOf(w.token)
              return <button type="button" key={w.token} disabled={busy||(position<0&&chosen.length>=6)}
                onClick={()=>setChosen(position<0?[...chosen,w.token]:chosen.filter(t=>t!==w.token))}
                aria-pressed={position>=0} title={w.title} className="flex w-full items-center gap-2 rounded-lg p-1.5 text-left hover:bg-accent aria-pressed:bg-primary/10">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md border text-xs text-primary">{position>=0?position+1:'+'}</span>
                <span className="truncate">{w.title}</span>
              </button>
            })}
          </div>
          {chosen.filter(t=>!t.startsWith('new:')).map(t=><label key={t} className="flex items-center gap-2 text-xs"><input type="checkbox" checked={readOnly.includes(t)} onChange={e=>restrict(e.target.checked?[...readOnly,t]:readOnly.filter(x=>x!==t))}/>App {chosen.indexOf(t)+1} · Read only</label>)}
          <Button size="sm" className="w-full" disabled={!chosen.length||busy} onClick={()=>void handle(undefined,'start')}>Start hands-free session</Button>
        </div>}
        {windows && !multi && <div className="rounded-xl border p-3 text-sm">
          <div className="flex items-center justify-between"><strong>Choose an open window</strong>
            <Button variant="ghost" size="sm" onClick={()=>setWindows(null)} disabled={busy}>Cancel</Button></div>
          <div className="max-h-44 space-y-1 overflow-y-auto">
            {!windows.length && <p>Bring a supported window out of the taskbar and try again.</p>}
            {windows.map(w=><button key={w.token} disabled={busy} onClick={()=>void handle(w.token,'scan')}
              className="block w-full truncate rounded-lg p-2 text-left hover:bg-accent" title={w.title}>{w.title}</button>)}
          </div>
        </div>}
        {view && <div className="rounded-xl border p-3">
          <div className="flex items-center gap-2 text-sm"><strong className="flex-1 truncate" title={view.title}>{view.title}</strong>
            <Button variant="ghost" size="icon-sm" aria-label="Refresh window" disabled={locked} onClick={()=>void handle(undefined,'scan')}><RefreshCw size={14}/></Button>
          </div>
          <div className="mt-1 flex items-center gap-3 text-xs">
            {view.image?<Image unoptimized width={320} height={180} alt="Last shared snapshot" className="max-h-28 w-2/5 rounded-md object-contain" src={'data:image/jpeg;base64,'+view.image}/>:<span>Controls only</span>}
            <div className="max-h-28 flex-1 overflow-y-auto">
              {!view.controls.length && 'No accessible controls found.'}
              {view.controls.map(c=><p key={c.id} className="truncate py-0.5" title={c.name}>#{c.id} · {c.name} <span className="text-muted-foreground">{c.editable?'field':c.kind}</span></p>)}
            </div>
          </div>
        </div>}
        <div aria-live="polite" className="space-y-2 text-sm">
          {view?.image&&<><Button variant="outline" size="sm" disabled={busy} onClick={async()=>{
            const image=view.image!
            try{extract(await window.yuri!.ocr(image)||'No text recognized.')}catch{extract('Check that an OCR language is installed in Windows.')}
          }}>Read snapshot text</Button>
          {extracted&&<pre className="max-h-40 overflow-auto whitespace-pre-wrap text-xs">{extracted}</pre>}</>}
          {request && <p className="break-words text-muted-foreground">{request}</p>}
          {reply && <p className="break-words leading-relaxed">{reply}</p>}
          {hint && <p className="text-primary">{hint}</p>}
        </div>
        {steps && view && <div className="space-y-2 rounded-xl border p-3 text-sm">
          {steps.map((s,i)=><p key={i} className="break-words">{i+1}. {s.op} {s.text && '“'+s.text+'” into '}#{s.id} {view.controls.find(c=>c.id===s.id)?.name}</p>)}
          <div className="flex gap-2">
            <Button size="sm" disabled={busy} onClick={()=>void handle(undefined,'execute')}>Review &amp; run</Button>
            <Button size="sm" variant="outline" disabled={busy} onClick={()=>{setSteps(undefined);setReply('Cancelled.')}}>Discard</Button>
          </div>
        </div>}
        {webStatus&&<div className="flex items-center gap-2 rounded-lg border p-2 text-sm"><span role="status" className="min-w-0 flex-1 truncate">{webStatus}</span><Button size="sm" variant="outline" onClick={()=>void window.yuri?.cancelWeb()}>Stop task</Button></div>}
        {webResult&&<details className="rounded-xl border p-3 text-xs"><summary>Tool results and steps</summary><div className="mt-2 max-h-64 overflow-y-auto whitespace-pre-wrap break-words">{webResult.includes(" returned a result.\n\n~~~text\n")?<PluginResult content={webResult}/>:webResult}</div></details>}
        {!!batchResults.length&&<details className="rounded-xl border p-3 text-xs"><summary>Local answers · {batchResults.length}</summary>
        {batchResults.map((s,i)=><p key={i} className="mt-3 max-h-48 overflow-auto whitespace-pre-wrap break-words">{s}</p>)}
        <button className="mt-2 text-primary" onClick={()=>downloadText(batchResults.join('\n\n---\n\n'),'Yuri-answers.txt','text/plain')}>Save answers</button></details>}
        {dictation&&<div className="grid gap-2 rounded-xl border p-3 text-xs">
          <label>Dictation · stays in this session<textarea value={dictation} onChange={e=>transcribe(e.target.value)} className="mt-2 block min-h-24 w-full rounded-lg bg-secondary p-2 text-sm"/></label>
          <div className="flex gap-3"><button onClick={async()=>{try{await navigator.clipboard.writeText(dictation);setHint('Copied. Paste in your chosen app.')}catch{setHint('Select and copy the text manually.')}}}>Copy</button>
          <button onClick={()=>{transcribe('');setReview(false);setHint('')}}>Clear</button></div></div>}
        {webResult&&<button className="text-left text-xs text-primary" onClick={()=>downloadText(webResult,'Yuri-result.txt','text/plain')}>Save results and sources</button>}
        {!steps&&!windows&&<details className="rounded-xl border p-3 text-xs" open={pending.length>0||undefined}>
          <summary className="cursor-pointer">Task queue · {pending.length} of 6</summary>
          <p className="my-2 text-muted-foreground">Queue typed requests for review. Stop clears the queue. Say “I meant tomorrow” to revise a request or “Dictate” followed by text.</p>
          {pending.map((s,i)=><div className="flex items-center gap-2 py-1" key={s}><span className="min-w-0 flex-1 truncate" title={s}>{i+1}. {s}</span>
          <button disabled={busy||!!input.trim()} className="text-primary" onClick={()=>{setInput(s);setReview(true);queue(items=>items.filter(x=>x!==s))}}>Review</button>
          <button disabled={busy} onClick={()=>queue(items=>items.filter(x=>x!==s))}>Remove</button></div>)}
          {!!pending.length&&<button className="mr-3 text-primary disabled:opacity-50" disabled={busy||live||!!input||!!apps.length} onClick={()=>void answerQueue()}>Answer all locally · no tools</button>}
          <button disabled={!input.trim()||busy||pending.length>=6||pending.includes(input.trim())} className="mt-1 text-primary disabled:opacity-50" onClick={()=>{queue(items=>addRequest(items,input));setInput('');setReview(false)}}>Add current request</button>
        </details>}
        {!steps && !windows && <form className="flex items-center gap-1 rounded-xl border bg-background px-2 py-1.5 focus-within:border-primary"
          onSubmit={e=>{e.preventDefault();if(input.trim())void handle(input)}}>
          <input value={input} disabled={busy} maxLength={1000} onChange={e=>setInput(e.target.value)}
            aria-label="Request for Yuri" placeholder="Or type a request…" className="min-w-0 flex-1 bg-transparent px-1 text-sm outline-none"/>
          {review && <Button type="button" size="sm" variant="ghost" onClick={()=>{setReview(false);setInput('');setHint('')}}>{live?'Resume':'Clear'}</Button>}
          <Button size="icon-sm" aria-label="Send request" disabled={busy || !input.trim()} type="submit"><ArrowUp/></Button>
        </form>}
        {phase==='talking'&&<Button size="sm" variant="outline" onClick={()=>quiet()}>Stop speaking</Button>}
        {remaining>0&&<p className="text-xs text-muted-foreground">Session ends in {Math.floor(remaining/60)}m {remaining%60}s</p>}
        {!windows&&<VoiceTools busy={busy} live={live} review={s=>{setInput(s);setReview(true)}}/>}
        {!!recent.length && <details className="rounded-xl border p-3 text-xs">
          <summary className="cursor-pointer">Task history · this session</summary>
          {!!heardLog.length&&<><strong>Recent voice commands</strong>
          {heardLog.map((t,i)=><button key={i} className="block w-full truncate p-1 text-left" onClick={()=>{setInput(t);setReview(true)}}>{t}</button>)}
          <button className="text-primary" onClick={()=>keep([])}>Clear voice history</button></>}
          <ol className="my-2 max-h-36 space-y-1 overflow-auto">{recent.map((s,i)=><li key={i}>{s}</li>)}</ol>
          <button type="button" className="underline" onClick={()=>setRecent([])}>Clear history</button>
        </details>}
        {!!taskLog.length&&<button className="text-left text-xs text-muted-foreground" onClick={()=>downloadText(JSON.stringify({completed:taskLog.length,steps:taskLog.map(line=>line.match(/^App [1-6] · (?:focus|describe|read|write|paste|move|click)/)?.[0]||'Completed step'),status:taskStatus.startsWith('Blocked')?'blocked':'completed'},null,2),'yuri-task.json','application/json')}>Export redacted task report</button>}
        {!windows&&!busy&&<Workflows yuri apply={v=>{setInput(v);setReview(true)}}/>}
        {!windows&&!busy&&<details className="rounded-xl border p-3 text-xs"><summary className="cursor-pointer">Reusable requests</summary>
        <p className="my-2">Save a pattern with a blank field such as “Type {'{value}'} into Message”. Only save non-sensitive text.</p>
        {desk.templates.map((s,i)=><div className="flex gap-2" key={i}><button className="flex-1 truncate py-1 text-left" onClick={async()=>{const text=s.includes('{value}')?await requestText('Fill in your request', 'Preview request', 'Enter a value', s):'';if(text!==null){setInput(s.replaceAll('{value}',()=>text));setReview(true)}}}>{s}</button><button onClick={()=>saveDesk({templates:desk.templates.filter((_,n)=>n!==i)})}>Remove</button></div>)}
        <button className="mt-2 text-primary" onClick={async()=>{const s=await requestText('Create a template', 'Save template', 'Summarize {value} in three points', 'Use {value} for text you want to fill in each time.');if(s?.trim())saveDesk({templates:[...desk.templates,s.slice(0,500)].slice(-20)})}}>Add template</button></details>}
        {prefs && !apps.length && !view && !windows && <details className="rounded-xl border bg-muted/40 px-3 py-2 text-xs">
          <summary className="cursor-pointer font-medium">Windows &amp; shortcuts</summary>
          <div className="mt-3 grid gap-2">
            <label className="flex items-center gap-2"><input type="checkbox" disabled={!prefs.installed||prefs.unavailable.includes('System tray')} checked={prefs.startup}
              onChange={e=>void window.yuri?.desktop({startup:e.target.checked}).then(setPrefs)}/> Start in tray at sign-in {prefs.installed?'':'(installed app only)'}</label>
            <label className="flex items-center gap-2"><input type="checkbox" disabled={prefs.unavailable.includes('System tray')} checked={prefs.tray}
              onChange={e=>void window.yuri?.desktop({tray:e.target.checked}).then(setPrefs)}/> Keep X1 in the tray on close</label>
            {prefs.keys?.map((v,i)=><label key={i}>{i?'Speak once':'Prompt'} <select className="rounded border bg-background p-1" value={v} onChange={e=>void window.yuri?.desktop({change:{index:i,keys:e.target.value.replace('Ctrl','Control')}}).then(setPrefs)}>{['Ctrl+Shift+Y','Ctrl+Alt+Space','Ctrl+Shift+K','Ctrl+Alt+J','Ctrl+Shift+H'].map(k=><option key={k}>{k}</option>)}</select></label>)}
            <span>Ctrl+Shift+U · Preview selected text</span>
            {!!prefs.unavailable.length && <span role="alert">Unavailable · {prefs.unavailable.join(', ')}</span>}
            {prefs.error && <span role="alert">{prefs.error}</span>}
          </div>
        </details>}
        <p className="text-xs leading-relaxed text-muted-foreground">
          {apps.length?'Try “Copy Message from app one to Message in app two” or “Summarize app one”. Start a more complex goal with “Task”. Yuri can fill empty fields automatically.':view?'Share Firefox, Brave or Chrome. Browser commands include scroll down, go back, and next tab. Ask “What’s on my screen?” or try “Click Message then type hello then click Apply”. Use “Task” for a suggested plan. Check every step before you approve.':
            'Say “'+desk.wakePhrase+', open Calculator” in one breath. For a longer request, say “'+desk.wakePhrase+'” and wait for Listening. Choose Run in background to keep the controls nearby.'}
          {' '}Continuous voice listens between replies. Sessions last up to 30 minutes. Ctrl+Alt+Y stops voice and sharing.
        </p>
      </div>,panel)}
    </>
}
