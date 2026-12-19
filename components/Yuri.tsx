'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowUp, AudioLines, Mic, Square, Volume2, VolumeX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { useStore } from '@/store'

declare global {
  interface Window {
    yuri?: {
      listen(): Promise<{ text?: string; error?: string; review?: boolean }>
      run(text: string): Promise<{ reply?: string; question?: boolean; theme?: 'light' | 'dark' }>
      speak(text: string): Promise<boolean>
      stop(): Promise<void>
      onReady(handler: () => void): () => void
    }
  }
}

async function answer(text: string, signal: AbortSignal) {
  const res = await fetch('/api/chat', {
    method: 'POST', signal, headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: useStore.getState().selectedModel || 'Qwen3.5-0.8B',
      messages: [
        { role: 'system', content: 'You are Yuri. Answer the question in one or two short spoken sentences. You cannot see or operate the PC. Never claim to have performed an action.' },
        { role: 'user', content: text },
      ],
      options: { num_predict: 90, temperature: 0.4 },
    }),
  })
  if (!res.ok) throw Error('Model unavailable')
  const lines = (await res.text()).trim().split('\n')
  const message = lines.map(line => JSON.parse(line).message?.content || '').join('').trim()
  if (!message) throw Error('Empty answer')
  return message
}

const phases = {
  idle: 'Ready', starting: 'Getting the microphone ready…', listening: 'Listening…',
  working: 'Working…', answering: 'Thinking…', talking: 'Speaking…',
}

export function Yuri() {
  const [enabled, setEnabled] = useState(false)
  const [open, setOpen] = useState(false)
  const [phase, setPhase] = useState<keyof typeof phases>('idle')
  const [input, setInput] = useState('')
  const [reply, setReply] = useState('')
  const [request, setRequest] = useState('')
  const [sound, setSound] = useState(true)
  const [hint, setHint] = useState('')
  const active = useRef(0)
  const controller = useRef<AbortController | null>(null)
  const soundEnabled = useRef(true)
  const busy = phase !== 'idle'

  const stop = useCallback(() => {
    active.current++
    controller.current?.abort()
    void window.yuri?.stop().catch(() => {})
    setPhase('idle')
  }, [])
  useEffect(() => {
    if (!window.yuri) return
    setEnabled(true)
    const off = window.yuri.onReady(() => setPhase(v => v === 'starting' ? 'listening' : v))
    function shortcut(e: KeyboardEvent) {
      if (e.ctrlKey && e.shiftKey && e.code === 'KeyY' && !e.repeat) {
        e.preventDefault()
        if (open) { stop(); setOpen(false) }
        else if (!document.querySelector('[role="dialog"],[role="alertdialog"]')) setOpen(true)
      }
    }
    window.addEventListener('keydown', shortcut)
    return () => { off(); window.removeEventListener('keydown', shortcut) }
  }, [open, stop])
  useEffect(() => {
    if (phase !== 'listening' && phase !== 'starting') return
    window.addEventListener('blur',stop)
    return () => window.removeEventListener('blur',stop)
  }, [phase, stop])

  async function handle(typed?: string) {
    const api = window.yuri
    if (!api || busy) return
    const turn = ++active.current
    const current = () => active.current === turn
    setHint('')
    setReply('')
    setRequest('')
    try {
      let text = typed?.trim()
      if (!text) {
        setPhase('starting')
        const result = await api.listen()
        if (!current()) return
        if (!result.text) { setHint(result.error || 'Please try again.'); return }
        text = result.text
        if (result.review) {
          setInput(text)
          setHint('Check what I heard, then press Enter to continue.')
          return
        }
      }
      if (!current()) return
      setRequest(text)
      setInput('')
      setPhase('working')
      const action = await api.run(text)
      if (!current()) return
      if (action.theme && action.theme !== useStore.getState().theme) useStore.getState().toggleTheme()
      let result = action.reply || ''
      if (action.question) {
        setPhase('answering')
        controller.current = new AbortController()
        result = await answer(text,controller.current.signal)
      }
      if (!current()) return
      setReply(result)
      if (soundEnabled.current && result) {
        setPhase('talking')
        const spoken = await api.speak(result)
        if (current() && !spoken) setHint('Voice playback is unavailable. Check your Windows speech settings.')
      }
    } catch {
      if (current()) setHint('I couldn’t complete that request. Try a shorter command.')
    } finally {
      if (current()) setPhase('idle')
    }
  }
  if (!enabled) return null
  return (
    <Dialog open={open} onOpenChange={value => { if (!value) stop(); setOpen(value) }}>
      <Button variant="ghost" size="sm" className="gap-1.5 text-primary" title="Talk to Yuri (Ctrl+Shift+Y)"
        aria-label="Talk to Yuri" onClick={() => setOpen(true)}><AudioLines size={16} />Yuri</Button>
      <DialogContent data-yuri-panel="" className="max-w-[460px] gap-4 p-6">
        <div className="flex items-center justify-between pr-8">
          <DialogTitle className="flex items-center gap-2"><AudioLines className="text-primary" size={21}/>Yuri</DialogTitle>
          <Button variant="ghost" size="icon-sm" aria-label={sound ? 'Mute replies' : 'Speak replies'}
            onClick={() => {
              if (phase === 'talking') stop()
              soundEnabled.current = !sound
              setSound(!sound)
            }}>{sound ? <Volume2/> : <VolumeX/>}</Button>
        </div>
        <div className="flex flex-col items-center gap-3 rounded-2xl bg-gradient-to-b from-primary/10 to-transparent px-4 pt-7">
          <Button size="icon" aria-label={busy ? 'Stop Yuri' : 'Listen for a command'}
            onClick={() => busy ? stop() : void handle()}
            className={'h-16 w-16 rounded-full ring-8 ring-primary/10 ' + (phase === 'listening' ? 'motion-safe:animate-pulse' : '')}>
            {busy ? <Square fill="currentColor" className="!h-5 !w-5"/> : <Mic className="!h-6 !w-6"/>}
          </Button>
          <strong role="status" className="mt-2 text-sm">{busy ? phases[phase] : 'Tap to talk'}</strong>
          <DialogDescription className="text-center text-xs">One request at a time · English · Windows speech</DialogDescription>
        </div>
        <div aria-live="polite" className="space-y-2 text-sm">
          {request && <p className="break-words text-muted-foreground">{request}</p>}
          {reply && <p className="break-words leading-relaxed">{reply}</p>}
          {hint && <p className="text-primary">{hint}</p>}
          {!request && !hint && !busy && <div className="flex flex-wrap justify-center gap-1.5">
            {['Open Calculator', 'Open Downloads', 'What time is it?', 'Help'].map(label =>
              <button type="button" key={label} onClick={() => void handle(label)}
                className="rounded-full border bg-card px-3 py-1.5 text-xs hover:bg-accent">{label}</button>)}
          </div>}
        </div>
        <form className="flex items-center gap-1 rounded-xl border bg-background px-2 py-1.5 focus-within:border-primary"
          onSubmit={e => { e.preventDefault(); if (input.trim()) void handle(input) }}>
          <input value={input} disabled={busy} maxLength={1000} onChange={e => setInput(e.target.value)}
            aria-label="Request for Yuri" placeholder="Or type a request…" className="min-w-0 flex-1 bg-transparent px-1 text-sm outline-none"/>
          <Button size="icon-sm" aria-label="Send request" disabled={busy || !input.trim()} type="submit"><ArrowUp/></Button>
        </form>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Try “Take a note, call Sam tomorrow” or “Search for train times”. Yuri asks before saving or searching. Press Esc to stop.
        </p>
      </DialogContent>
    </Dialog>
  )
}
