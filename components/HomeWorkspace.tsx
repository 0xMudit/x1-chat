'use client'
import {useApi} from '@/lib/api-models'

import {useLook} from "@/lib/refined"
import { useEffect, useId, useState, type ReactNode } from 'react'
import {
  BookOpen, CalendarDays, Code2, FileText, GraduationCap, Lightbulb, Lock, Brain, ArrowUpRight,
  PenLine, SearchCode, Shuffle,
} from 'lucide-react'
import { useStore } from '@/store'
import { useDesk } from '@/lib/workspace'

const starts = [
  { icon: Lightbulb, title: 'Explore an idea', prompt: 'Help me explore an idea. Ask me what I want to work on, then suggest three directions.' },
  { icon: PenLine, title: 'Draft a message', prompt: 'Help me draft a clear, friendly message. Ask me who it is for and what it should say.' },
  { icon: Code2, title: 'Write code', prompt: 'Help me write code. Ask me about the project, language and expected behavior first.' },
  { icon: GraduationCap, title: 'Quiz me', prompt: 'Give me a five-question quiz on a topic I choose. Ask one question at a time.' },
  { icon: BookOpen, title: 'Study a topic', prompt: 'Help me study a topic. Ask me what I want to learn and explain it with examples.' },
  { icon: CalendarDays, title: 'Make a plan', prompt: 'Help me turn a goal into a practical plan. Ask me about the goal and timeline.' },
  { icon: FileText, title: 'Summarize text', prompt: 'Summarize the text I share into clear key points. Ask me to paste the text.' },
  { icon: SearchCode, title: 'Review code', prompt: 'Review the code I share for correctness and suggest useful tests.' },
]

// Sunrise over the water. Scope gradient IDs to this instance of the welcome screen.
function Sunrise() {
  const id = useId()
  return (
    <svg className="home-emblem" viewBox="0 0 132 90" fill="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={id+'-sun'} x2="0" y2="1">
          <stop stopColor="#ffe99d"/>
          <stop offset=".55" stopColor="#ffae58"/>
          <stop offset="1" stopColor="#ff6843"/>
        </linearGradient>
        <radialGradient id={id+'-dawn'}>
          <stop stopColor="#ff9c48" stopOpacity=".48"/>
          <stop offset="1" stopColor="#ff753e" stopOpacity="0"/>
        </radialGradient>
        <linearGradient id={id+'-horizon'}>
          <stop stopColor="#c94438"/>
          <stop offset=".3" stopColor="#ff8250"/>
          <stop offset=".5" stopColor="#ffdc84"/>
          <stop offset=".7" stopColor="#ff8250"/>
          <stop offset="1" stopColor="#c94438"/>
        </linearGradient>
      </defs>
      <ellipse cx="66" cy="46" rx="60" ry="44" fill={'url(#'+id+'-dawn)'}/>
      <g stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
        <path d="M66 5v8 M42 11l4 7 M90 11l-4 7 M24 29l7 4 M108 29l-7 4"/>
        <path d="M54 12l1 3 M78 12l-1 3 M35 22l2 2 M97 22l-2 2" opacity=".55" strokeWidth="1.6"/>
      </g>
      <path d="M36 55a30 30 0 0 1 60 0Z" fill={'url(#'+id+'-sun)'}/>
      <path d="M9 54Q18 52 30 43T47 42L66 55 82 47Q93 38 99 42T123 55H9Z" fill="#ff9861"/>
      <path d="M6 56Q24 45 35 48T57 56H6ZM75 56Q89 54 99 47T119 48L128 56Z" fill="#de5540"/>
      <path d="M7 56H125M24 63H49M83 63H108M36 70H46M86 70H96" stroke={'url(#'+id+'-horizon)'} strokeWidth="2.5" strokeLinecap="round"/>
      <path d="M47 60H84L76 63H56ZM54 66H78L73 69H59ZM60 73H72L67 76H63ZM63 80H69L66 82Z" fill={'url(#'+id+'-sun)'}/>
    </svg>
  )
}

export function HomeWorkspace({ children, onMemory }: { children?: ReactNode; onMemory?: () => void }) {
  const {name,layout}=useLook()
  const [hour,time]=useState<number>()
  useEffect(()=>{const tick=()=>time(new Date().getHours());tick();const clock=setInterval(tick,60000);return ()=>clearInterval(clock)},[])
  const chats=useStore(s=>s.chats)
  const shelves=useDesk(d=>d.shelves)
  const recent=chats.find(c=>!c.id.startsWith('temp-')&&!shelves[c.id]&&c.messages.length)
  const cloud=useApi(s=>s.selected)
  const memoryOn = useDesk(d => d.memoryOn)
  const [offset, setOffset] = useState(0)
  const temporary = useStore(s => s.activeId?.startsWith('temp-'))
  const category = useStore(s => !s.activeId && s.pendingCategory)
  return (
    <div className="home-scroll">
      <section className="home-content" aria-labelledby="welcome-title">
        <div className="home-intro">
          <Sunrise />
          {!temporary&&!category&&hour!==undefined&&<span className="ref-greeting">Good {hour<12?'morning':hour<18?'afternoon':'evening'}{name.trim()?', '+name.trim():''}</span>}
          <h1 id="welcome-title">
            {temporary ? 'Temporary chat' : category || 'What’s on your mind?'}
          </h1>
          {category && <p>New chat in this category</p>}
          {temporary && <p>Memory is off. Messages disappear when you leave.</p>}
        </div>
        {children}
        {!temporary&&!category&&recent&&layout!=='Essentials'&&<div className="ref-resume">
          <button onClick={()=>useStore.getState().setActiveId(recent.id)}><span>Resume</span><b>{recent.title}</b><ArrowUpRight size={14}/></button>
          <button onClick={()=>window.dispatchEvent(new CustomEvent('x1-compose',{detail:/code|program|debug|function/i.test(recent.title)?'Help me plan a code review for '+recent.title:'Help me plan the next steps for '+recent.title}))}>Plan next steps</button>
        </div>}
        <div className="quick-starts" role="group" aria-label="Quick starts">
          <div className="quick-heading">
            <h2>Quick starts</h2>
            <button type="button" className="shuffle" aria-label="Shuffle quick starts"
              onClick={() => setOffset(v => (v + 4) % starts.length)}>
              <Shuffle size={15} aria-hidden="true" />Shuffle
            </button>
          </div>
          <div className="quick-list" aria-live="polite">
            {starts.slice(offset, offset + 4).map(({ icon: Icon, title, prompt }) => (
              <button type="button" key={title} className="quick-card"
                onClick={() => window.dispatchEvent(new CustomEvent('x1-compose', { detail: prompt }))}>
                <span className="start-icon"><Icon size={19} aria-hidden="true" /></span>
                <span>{title}</span>
                <ArrowUpRight className="start-arrow" size={15} aria-hidden="true"/>
              </button>
            ))}
          </div>
        </div>
      </section>
      <div className="home-privacy">
        <span><Lock size={13} aria-hidden="true" />{temporary ? 'Temporary chat' : cloud ? 'API chat · Text shared with provider' : 'Chats stay on this device'}</span>
        {!temporary&&<button type="button" onClick={()=>window.dispatchEvent(new CustomEvent('x1-commands',{detail:'today'}))}><CalendarDays size={14}/>Today</button>}
        {!temporary && !cloud && onMemory && <button type="button" onClick={onMemory} title="Manage local memory">
          <Brain size={14} aria-hidden="true" />Memory {memoryOn ? 'on' : 'off'}
        </button>}
      </div>
    </div>
  )
}
