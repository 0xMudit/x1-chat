'use client'

import { useState, type ReactNode } from 'react'
import {
  BookOpen, CalendarDays, Code2, FileText, GraduationCap, Lightbulb, Lock, Brain, ArrowUpRight,
  PenLine, SearchCode, Shuffle,
} from 'lucide-react'
import { useStore } from '@/store'
import quotes from '@/lib/quotes.json'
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

export function HomeWorkspace({ children, onMemory }: { children?: ReactNode; onMemory?: () => void }) {
  const memoryOn = useDesk(d => d.memoryOn)
  const [offset, setOffset] = useState(0)
  const quoteIndex = useDesk(d=>d.quoteIndex)
  const temporary = useStore(s => s.activeId?.startsWith('temp-'))
  const category = useStore(s => !s.activeId && s.pendingCategory)
  return (
    <div className="home-scroll">
      <section className="home-content" aria-labelledby="welcome-title">
        <div className="valley-intro">
          <div className="valley-copy">
            <h1 id="welcome-title" className={!temporary && !category ? 'opening-quote' : ''}>
              {temporary ? 'Temporary chat' : category || quotes[quoteIndex] || ' '}
            </h1>
            {category && <p>New chat in this category</p>}
            {temporary && <p>Memory is off. Messages disappear when you leave.</p>}
          </div>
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
        <span><Lock size={13} aria-hidden="true" />{temporary ? 'Temporary chat' : 'Chats stay on this device'}</span>
        {!temporary && onMemory && <button type="button" onClick={onMemory} title="Manage local memory">
          <Brain size={14} aria-hidden="true" />Memory {memoryOn ? 'on' : 'off'}
        </button>}
      </div>
    </div>
  )
}
