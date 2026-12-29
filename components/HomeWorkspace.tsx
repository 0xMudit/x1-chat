'use client'
import {useApi} from '@/lib/api-models'

import { useId, useState, type ReactNode } from 'react'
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

// A folded bird and a rising star. Inline paths stay crisp at any text scale.
function HomeEmblem() {
  const id = useId()
  return (
    <svg className="home-emblem" viewBox="0 0 132 90" fill="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={id+'-wing'} x1="33" y1="13" x2="70" y2="56" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ffe2b2"/><stop offset=".53" stopColor="#ffab75"/><stop offset="1" stopColor="#ff6946"/>
        </linearGradient>
        <linearGradient id={id+'-fold'} x1="37" y1="70" x2="90" y2="38" gradientUnits="userSpaceOnUse">
          <stop stopColor="#c43d42"/><stop offset=".5" stopColor="#ff7855"/><stop offset="1" stopColor="#ffc889"/>
        </linearGradient>
      </defs>
      <path d="M9 69Q35 83 76 68T123 35" stroke="currentColor" strokeOpacity=".4" strokeDasharray="1 4" strokeLinecap="round"/>
      <path d="M39 48 69 6 73 49Z" fill="#ed6344"/>
      <path d="M69 6 59 48 73 49Z" fill="#a8383d"/>
      <path d="M13 51 64 43 79 59 52 62Z" fill="#fd9b66"/>
      <path d="M13 51 52 62 60 55Z" fill="#ce4841"/>
      <path d="M57 58 26 14 71 41 81 57Z" fill={'url(#'+id+'-wing)'}/>
      <path d="M26 14 71 41 79 57Z" fill="#ffe4bd" opacity=".52"/>
      <path d="M50 62 80 56 59 73Z" fill="#bc393b"/>
      <path d="M36 76 62 51 89 33 79 58Z" fill={'url(#'+id+'-fold)'}/>
      <path d="M36 76 71 48 89 33 62 51Z" fill="#ffdab4"/>
      <path d="M79 58 89 33 97 35Z" fill="#ff965f"/>
      <path d="M89 33 97 35 104 45Z" fill="#ffc485"/>
      <path d="M106 9Q107 19 115 20Q107 21 106 31Q105 21 97 20Q105 19 106 9Z" fill="currentColor"/>
      <circle cx="119" cy="14" r="1.8" fill="currentColor"/>
      <path d="M14 30v8m-4-4h8" stroke="currentColor" strokeOpacity=".72" strokeLinecap="round" strokeWidth="1.6"/>
    </svg>
  )
}

export function HomeWorkspace({ children, onMemory }: { children?: ReactNode; onMemory?: () => void }) {
  const cloud=useApi(s=>s.selected)
  const memoryOn = useDesk(d => d.memoryOn)
  const [offset, setOffset] = useState(0)
  const temporary = useStore(s => s.activeId?.startsWith('temp-'))
  const category = useStore(s => !s.activeId && s.pendingCategory)
  return (
    <div className="home-scroll">
      <section className="home-content" aria-labelledby="welcome-title">
        <div className="home-intro">
          <HomeEmblem />
          <h1 id="welcome-title">
            {temporary ? 'Temporary chat' : category || 'What’s on your mind?'}
          </h1>
          {category && <p>New chat in this category</p>}
          {temporary && <p>Memory is off. Messages disappear when you leave.</p>}
        </div>
        {children}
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
        {!temporary && !cloud && onMemory && <button type="button" onClick={onMemory} title="Manage local memory">
          <Brain size={14} aria-hidden="true" />Memory {memoryOn ? 'on' : 'off'}
        </button>}
      </div>
    </div>
  )
}
