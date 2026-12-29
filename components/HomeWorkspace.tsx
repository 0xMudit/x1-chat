'use client'

import { useState, type ReactNode } from 'react'
import {
  BookOpen, CalendarDays, Code2, FileText, GraduationCap, Lightbulb, Lock,
  PenLine, SearchCode, Shuffle,
} from 'lucide-react'
import { useStore } from '@/store'
import quotes from '@/lib/quotes.json'
import { useDesk } from '@/lib/workspace'
import { Horizon } from './Horizon'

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

export function HomeWorkspace({ children }: { children: ReactNode }) {
  const [offset, setOffset] = useState(0)
  const quoteIndex = useDesk(d=>d.quoteIndex)
  const temporary = useStore(s => s.activeId?.startsWith('temp-'))
  const category = useStore(s => !s.activeId && s.pendingCategory)
  return (
    <div className="home-scroll">
      <section className="home-content" aria-labelledby="welcome-title">
        <Horizon />
        <h1 id="welcome-title" className={'max-w-full break-words'+(!temporary && !category ? ' opening-quote' : '')}>
          {temporary ? 'Temporary chat' : category || quotes[quoteIndex] || ' '}
        </h1>
        {category && <p className="temporary-note">New chat in this category</p>}
        {temporary && <p className="temporary-note">Messages disappear when you leave this chat.</p>}
        {children}
        <div className="quick-starts" role="group" aria-label="Quick starts">
          <div className="quick-list" aria-live="polite">
            {starts.slice(offset, offset + 4).map(({ icon: Icon, title, prompt }) => (
              <button type="button" key={title} className="quick-card"
                onClick={() => window.dispatchEvent(new CustomEvent('x1-compose', { detail: prompt }))}>
                <Icon size={16} aria-hidden="true" />{title}
              </button>
            ))}
          </div>
          <button type="button" className="shuffle" title="Shuffle quick starts" aria-label="Shuffle quick starts"
            onClick={() => setOffset(v => (v + 4) % starts.length)}>
            <Shuffle size={16} />
          </button>
        </div>
      </section>
      <p className="home-privacy"><Lock size={13} aria-hidden="true" />Chats stay local · Online searches share your query</p>
    </div>
  )
}
