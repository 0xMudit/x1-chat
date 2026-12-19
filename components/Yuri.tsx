'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowUp, AudioLines, Layers, Mic, Monitor, RefreshCw, Square, Volume2, VolumeX } from 'lucide-react'
import Image from 'next/image'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { useStore } from '@/store'
import { ask, readPlan, type Step, type Target, type Turn, type View } from './yuri-model'

const phases = {
  idle:'Tap to talk', starting:'Getting the microphone ready…', listening:'Listening…',
  working:'Working…', answering:'Thinking…', talking:'Speaking…', reading:'Reading window…',
  planning:'Preparing steps…', approval:'Waiting for approval…', running:'Running step',
}

export function Yuri() {
  const [enabled,setEnabled]=useState(false)
  const [open,setOpen]=useState(false)
  const [phase,setPhase]=useState<keyof typeof phases>('idle')
  const [input,setInput]=useState('')
  const [reply,setReply]=useState('')
  const [request,setRequest]=useState('')
  const [sound,setSound]=useState(true)
  const [hint,setHint]=useState('')
  const [live,setLive]=useState(false)
  const [review,setReview]=useState(false)
  const [windows,setWindows]=useState<Target[]|null>(null)
  const [apps,setApps]=useState<string[]>([])
  const [multi,setMulti]=useState(false)
  const [chosen,setChosen]=useState<string[]>([])
  const [taskLog,setTaskLog]=useState<string[]>([])
  const [taskStatus,setTaskStatus]=useState('')
  const [view,setView]=useState<View>()
  const [steps,setSteps]=useState<Step[]>()
  const [progress,setProgress]=useState(0)
  const history=useRef<Turn[]>([])
  const active=useRef(0)
  const controller=useRef<AbortController|null>(null)
  const soundEnabled=useRef(true)
  const busy=phase !== 'idle'

  const stop=useCallback((message='')=>{
    active.current++
    controller.current?.abort()
    void window.yuri?.stop().catch(()=>{})
    history.current=[]
    setApps([])
    setChosen([])
    setTaskLog([])
    setTaskStatus('')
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
    const off=window.yuri.onReady(()=>setPhase(v=>v==='starting'?'listening':v))
    const end=window.yuri.onEnd(()=>stop('Yuri stopped.'))
    const task=window.yuri.onTask(state=>{
      setTaskStatus((state.total?state.index+' / '+state.total+' · ':'')+state.message)
      if(state.log)setTaskLog(state.log)
    })
    const progress=window.yuri.onProgress(i=>{setPhase('running');setProgress(i+1)})
    return ()=>{off();end();progress();task();stop()}
  },[stop])
  useEffect(()=>{
    function shortcut(e:KeyboardEvent) {
      if (e.ctrlKey && e.shiftKey && e.code==='KeyY' && !e.repeat) {
        e.preventDefault()
        if(open) { stop(); setOpen(false) }
        else if(!document.querySelector('[role="dialog"],[role="alertdialog"]')) setOpen(true)
      }
    }
    window.addEventListener('keydown',shortcut)
    return ()=>window.removeEventListener('keydown',shortcut)
  },[open,stop])
  useEffect(()=>{
    if(live || (phase!=='listening' && phase!=='starting')) return
    const blur=()=>stop()
    window.addEventListener('blur',blur)
    return ()=>window.removeEventListener('blur',blur)
  },[phase,live,stop])

  type Mode='request'|'live'|'choose'|'scan'|'execute'|'multi'|'start'|'dock'
  async function handle(typed?:string,mode:Mode='request') {
    const api=window.yuri
    if(!api || (busy && mode!=='dock')) return
    const turn=++active.current
    const current=()=>turn===active.current
    const abort=new AbortController()
    controller.current=abort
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
        const spoken=await api.speak(message)
        if(current() && !spoken) setHint('Voice playback is unavailable. Check Windows speech settings.')
      }
    }
    try {
      if(mode==='dock'){await api.interrupt();if(!current())return}
      if(mode==='live') {
        const result=await api.continuous()
        if(!current()) return
        if('error' in result) throw Error(result.error)
        setLive(true)
        return
      }

      if(mode==='start'){
        setPhase('approval')
        const result=await api.startTasks(chosen)
        if(!current())return
        if('error' in result)throw Error(result.error)
        setApps(result.apps)
        setWindows(null)
        setChosen([])
        setInput('')
        setLive(true)
        setReply('Listening for a task. Say “stop Yuri” to end the session.')
        return
      }
      if(mode==='choose'||mode==='multi') {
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
        setPhase('starting')
        const heard=await api.listen()
        if(!current()) return
        if(heard.error) {stop(heard.error);return}
        if(!heard.text) {if(!live)setHint('I didn’t hear anything. Try again.');return}
        text=heard.text
        uncertain=!!heard.review
      }
      const command=text.trim().replace(/^(?:hey )?yuri[ ,]+/i,'').replace(/^(?:please |can you |could you )/i,'')
      if(/^(?:stop(?: listening| yuri| sharing| task)?|cancel(?: task)?)[.!?]*$/i.test(command)) {stop('Stopped.');return}
      setRequest(text)
      setReply('')
      if(uncertain) {
        setReview(true)
        setInput(text)
        setHint('Check what I heard, then press Enter to continue.')
        return
      }
      setReview(false)
      setInput('')
      setPhase('working')

      if(apps.length && /^(?:task\b|automate\b|help me\b|switch to (?!light mode|dark mode)|focus |use |go to |in |on |using |open (?:calculator|notepad|app |window )|launch (?:calculator|notepad)|copy |paste|describe |summarize |what(?:'s| is) (?:on|in) (?:app|window)|read |click |press |hit |select |move |wait |enter |fill |write |type |put |draft |transfer |take .+ from |i (?:want|would like) )/i.test(command)){
        setTaskLog([])
        setTaskStatus('Checking shared apps…')
        const result=await api.task(text)
        if(!current())return
        setTaskStatus('')
        setTaskLog(result.log||[])
        if('error' in result){
          await respond(result.error)
          return
        }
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
        history.current=[...history.current.slice(-4),{role:'user',content:text},{role:'assistant',content:result}]
      }
      await respond(result)
    } catch(e) {
      if(current()) {
        const message=e instanceof Error?e.message:'Try a shorter request.'
        if(mode==='execute' || mode==='live') stop(message)
        else {setHint(message);if(live)setReview(true)}
      }
    } finally {
      if(current()) setPhase('idle')
    }
  }
  const dock=useRef<(text:string)=>void>(()=>{})
  const interactive=phase==='idle'||phase==='listening'||phase==='starting'
  useEffect(()=>{dock.current=text=>{if(interactive&&!steps&&!windows&&!review)void handle(text,'dock')}})
  useEffect(()=>window.yuri?.onDock(text=>dock.current(text),enabled=>{
    if(!enabled){active.current++;setPhase('idle')}
    setLive(enabled)
  }),[])
  useEffect(()=>{
    if(!open)return
    const message=taskStatus||hint||(interactive ? reply : '')||phases[phase]
    void window.yuri?.dockStatus({message,locked:!interactive||!!steps||!!windows||review,review:review||!!steps})
  },[open,phase,reply,hint,steps,windows,review,interactive,taskStatus])
  const listen=useRef(()=>{})
  useEffect(()=>{listen.current=()=>void handle()})
  useEffect(()=>{
    if(!open || !live || busy || review || steps || windows || input) return
    const timer=setTimeout(()=>listen.current(),500)
    return ()=>clearTimeout(timer)
  },[open,live,busy,review,steps,windows,input])

  if(!enabled) return null
  function pauseVoice() {
    active.current++
    void window.yuri?.pause().catch(()=>stop())
    setPhase('idle')
    setLive(false)
  }
  const session=busy || live || !!view || !!apps.length
  const locked=busy || !!steps || !!windows
  return (
    <Dialog open={open} onOpenChange={value=>{if(!value)stop();setOpen(value)}}>
      <Button variant="ghost" size="sm" className="gap-1.5 text-primary" title="Talk to Yuri (Ctrl+Shift+Y)"
        aria-label="Talk to Yuri" onClick={()=>setOpen(true)}><AudioLines size={16}/>Yuri</Button>
      <DialogContent data-yuri-panel="" className="max-w-[560px] grid-cols-[minmax(0,1fr)] gap-3">
        <div className="flex items-center justify-between pr-8">
          <DialogTitle className="flex items-center gap-2"><AudioLines className="text-primary" size={21}/>Yuri</DialogTitle>
          <Button variant="ghost" size="sm" className="ml-auto" disabled={!interactive||!!windows||!!steps||review}
            onClick={async()=>{const result=await window.yuri?.background();if(result&&'error' in result)setHint(result.error)}}>
            Run in background
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label={sound?'Mute replies':'Speak replies'}
            onClick={()=>{soundEnabled.current=!sound;setSound(!sound);if(phase==='talking')stop()}}>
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
            <strong role="status" className="text-sm">{busy?phases[phase]:steps?'Review task':review?'Paused':live?'Voice on':phases.idle}
              {phase==='running' && ' '+progress+' of '+steps?.length}</strong>
            <DialogDescription className="text-xs">{session?'Esc stops Yuri in X1 Chat':'English · Windows speech on this PC'}</DialogDescription>
          </div>
          {session && <Button size="sm" variant="outline" onClick={()=>stop('Stopped.')}>Stop all</Button>}
        </div>
        <div className="flex gap-2">
          <Button variant={live?'default':'outline'} className="flex-1 gap-2" size="sm" aria-pressed={live}
            disabled={live ? busy && phase!=='listening' && phase!=='starting' : locked||review||!!input} onClick={()=>live?pauseVoice():void handle(undefined,'live')}>
            <AudioLines size={15}/>{live?'Pause voice':'Continuous voice'}</Button>
          {!apps.length && <Button variant="outline" className="flex-1 gap-2" size="sm" disabled={!view && (locked||review)}
            onClick={()=>view?stop():void handle(undefined,'choose')}><Monitor size={15}/>{view?'Stop sharing':'Share window'}</Button>}
        </div>

        {!view && !windows && !apps.length && <Button size="sm" variant="secondary" disabled={locked||live||review}
          onClick={()=>void handle(undefined,'multi')}><Layers size={15}/>Hands-free tasks across apps</Button>}
        {!!apps.length && <div className="space-y-2 rounded-xl border bg-card/60 p-3 text-xs">
          <div className="flex items-center gap-2"><Layers size={15} className="text-primary"/><strong>Hands-free tasks</strong>
            <span className="ml-auto text-muted-foreground">{apps.length} shared</span></div>
          <div className="grid grid-cols-2 gap-1.5">
            {apps.map((name,i)=><div key={i} title={name} className="truncate rounded-md bg-muted px-2 py-1.5"><b className="text-primary">App {i+1}</b> · {name}</div>)}
          </div>
          {!!taskLog.length && <ol className="max-h-28 overflow-y-auto text-muted-foreground">
            {taskLog.map((line,i)=><li key={i} className="truncate">✓ {line}</li>)}
          </ol>}
          {taskStatus && <p className="text-primary" role="status">{taskStatus}</p>}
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
        {!steps && !windows && <form className="flex items-center gap-1 rounded-xl border bg-background px-2 py-1.5 focus-within:border-primary"
          onSubmit={e=>{e.preventDefault();if(input.trim())void handle(input)}}>
          <input value={input} disabled={busy} maxLength={1000} onChange={e=>setInput(e.target.value)}
            aria-label="Request for Yuri" placeholder="Or type a request…" className="min-w-0 flex-1 bg-transparent px-1 text-sm outline-none"/>
          {review && <Button type="button" size="sm" variant="ghost" onClick={()=>{setReview(false);setInput('');setHint('')}}>{live?'Resume':'Clear'}</Button>}
          <Button size="icon-sm" aria-label="Send request" disabled={busy || !input.trim()} type="submit"><ArrowUp/></Button>
        </form>}
        <p className="text-xs leading-relaxed text-muted-foreground">
          {apps.length?'Try “Copy Message from app one to Message in app two” or “Summarize app one”. Start a more complex goal with “Task”. Yuri can fill empty fields automatically.':view?'Ask “What’s on my screen?” or try “Click Message then type hello then click Apply”. Use “Task” for a suggested plan. Check every step before you approve.':
            'Try “Open Calculator” or “What time is it?” Share one window for local snapshots and approved clicks or typing.'}
          {' '}Continuous voice listens between replies, even in the background. Pause voice to type or choose a window. Sessions end after 30 minutes. Ctrl+Alt+Y stops voice and sharing.
        </p>
      </DialogContent>
    </Dialog>
  )
}
