'use client'
import { useEffect, useRef, useState } from 'react'
import {
  BarChart3, Check, Code2, Copy, GraduationCap, Languages, Lightbulb, PenLine, RotateCcw,
} from 'lucide-react'
import { useStore } from '@/store'
import { MarkdownContent } from './MarkdownContent'
import type { Message } from '@/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

interface Props {
  onRegenerate: () => void
}

const PROMPTS = [
  { icon: Lightbulb, title: 'Learn', sub: 'Understand a complex idea', prompt: 'Explain a complex idea in simple terms.' },
  { icon: PenLine, title: 'Write', sub: 'Draft, brainstorm or refine', prompt: 'Help me brainstorm ideas for a project.' },
  { icon: Code2, title: 'Code', sub: 'Debug and build software', prompt: 'Help me write a Python program.' },
  { icon: GraduationCap, title: 'Study', sub: 'Practice with active recall', prompt: 'Create five active recall questions on a topic.' },
  { icon: BarChart3, title: 'Analyse', sub: 'Break down data or arguments', prompt: 'Analyse the pros and cons of this idea:' },
  { icon: Languages, title: 'Translate', sub: 'Multi-language tasks', prompt: 'Translate the following text to French:' },
]

function fillPrompt(prompt: string) {
  const ta = document.getElementById('promptInput') as HTMLTextAreaElement | null
  if (ta) {
    ta.value = prompt
    ta.focus()
    ta.dispatchEvent(new Event('input', { bubbles: true }))
  }
}

function WelcomeScreen() {
  return (
    <div className="m-auto w-full max-w-[760px] animate-fade-in px-1 pb-3 pt-3">
      <div className="mb-5 flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-b from-[#2f9bff] to-[#0071e3] text-sm font-bold tracking-tight text-white shadow-xl shadow-primary/25 ring-1 ring-white/15">
          X1
        </div>
        <span className="inline-flex items-center rounded-full border border-primary/30 bg-primary/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-primary">Beta</span>
      </div>
      <h1 className="mb-1.5 text-[clamp(26px,3.5vw,36px)] font-bold leading-[1.08] tracking-[-0.035em] text-foreground">
        What can I help with?
      </h1>
      <p className="mb-6 max-w-md text-sm leading-relaxed text-muted-foreground">
        Your private AI, running entirely on your machine.
      </p>
      <div className="suggestions grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {PROMPTS.map(({ icon: Icon, title, sub, prompt }) => (
          <button
            key={title}
            onClick={() => fillPrompt(prompt)}
            className="group flex flex-col items-start gap-1 rounded-2xl border border-border/70 bg-card/70 p-3.5 text-left backdrop-blur-xl transition-all duration-200 hover:-translate-y-0.5 hover:border-border hover:bg-card hover:shadow-lg hover:shadow-black/20 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
          >
            <span className="mb-1 flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
              <Icon className="h-3.5 w-3.5" />
            </span>
            <span className="text-[13px] font-semibold tracking-tight text-foreground">{title}</span>
            <span className="text-xs leading-relaxed text-muted-foreground">{sub}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

function UserMessage({ msg }: { msg: Message }) {
  return (
    <article className="flex animate-msg-in flex-col items-end gap-2">
      {msg.images && msg.images.length > 0 && (
        <div className="flex flex-wrap justify-end gap-2">
          {msg.images.map((src, i) => (
            <img
              key={i}
              src={src.startsWith('data:') ? src : 'data:image/png;base64,' + src}
              alt="Attached"
              className="max-h-40 max-w-[200px] rounded-xl border border-border/70 object-cover shadow-md"
            />
          ))}
        </div>
      )}
      <div className="max-w-[80%] whitespace-pre-wrap break-words rounded-[20px] rounded-br-[6px] bg-primary px-4 py-2.5 text-[14.5px] leading-relaxed text-primary-foreground shadow-md shadow-primary/20">
        {msg.content}
      </div>
    </article>
  )
}

function TypingDots() {
  return (
    <span className="inline-flex items-center gap-1 py-1.5" aria-label="Generating reply">
      {[0, 1, 2].map(i => (
        <span
          key={i}
          className="h-1.5 w-1.5 animate-bounce-dot rounded-full bg-muted-foreground"
          style={{ animationDelay: `${i * 0.15}s` }}
        />
      ))}
    </span>
  )
}

function AssistantMessage({ msg, isLast, onRegenerate }: { msg: Message; isLast: boolean; onRegenerate: () => void }) {
  const generating = useStore(s => s.generating)
  const isPending = isLast && generating && !msg.content
  const [copied, setCopied] = useState(false)

  async function copyText() {
    try {
      await navigator.clipboard.writeText(msg.content)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {}
  }

  return (
    <article className="group grid animate-msg-in grid-cols-[32px_1fr] items-start gap-3">
      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-primary/10 text-[10px] font-bold tracking-tight text-primary ring-1 ring-primary/20">
        X1
      </div>

      <div className="min-w-0 pt-0.5">
        <div className="mb-1.5 flex items-center gap-2">
          <span className="text-xs font-semibold tracking-tight text-foreground">X1 Chat</span>
          <Badge variant="outline" className="h-[18px] rounded-full border-border/60 px-1.5 text-[9px] font-medium">
            Local
          </Badge>
        </div>

        {isPending ? (
          <TypingDots />
        ) : (
          <MarkdownContent content={msg.content} />
        )}

        {msg.stopped && (
          <p className="mt-2 text-xs italic text-muted-foreground">Generation stopped.</p>
        )}

        {msg.perf && (
          <div className="mt-3 flex items-center gap-2 text-[11px] font-medium tabular-nums text-muted-foreground">
            <span className="h-1 w-1 rounded-full bg-primary/70" />
            {msg.perf.tps ? msg.perf.tps.toFixed(1) + ' t/s' : ''}
            {msg.perf.evalCount ? <span>· {msg.perf.evalCount} tokens</span> : null}
            {msg.perf.totalMs ? <span>· {(msg.perf.totalMs / 1000).toFixed(1)}s</span> : null}
          </div>
        )}

        {!generating && (
          <div className="mt-1.5 flex items-center gap-0.5 opacity-0 transition-opacity duration-150 focus-within:opacity-100 group-hover:opacity-100">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={copyText}
                  className="h-7 w-7 rounded-lg text-muted-foreground"
                  aria-label={copied ? 'Copied' : 'Copy reply'}
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
                </Button>
              </TooltipTrigger>
              <TooltipContent>{copied ? 'Copied' : 'Copy'}</TooltipContent>
            </Tooltip>
            {isLast && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={onRegenerate}
                    className="h-7 w-7 rounded-lg text-muted-foreground"
                    aria-label="Regenerate reply"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Regenerate</TooltipContent>
              </Tooltip>
            )}
          </div>
        )}
      </div>
    </article>
  )
}

export function MessageList({ onRegenerate }: Props) {
  const { chats, activeId } = useStore()
  const chat = chats.find(c => c.id === activeId) ?? null
  const ref = useRef<HTMLDivElement>(null)

  // Scroll to bottom on new content
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 300
    if (near) el.scrollTop = el.scrollHeight
  })

  return (
    <div ref={ref} className="flex-1 scroll-smooth overflow-y-auto">
      <div className="mx-auto flex min-h-full w-full max-w-[800px] flex-col gap-7 px-4 pb-4 pt-6 sm:px-6">
        {!chat || !chat.messages.length ? (
          <WelcomeScreen />
        ) : (
          chat.messages.map((msg, i) =>
            msg.role === 'user'
              ? <UserMessage key={i} msg={msg} />
              : (
                <AssistantMessage
                  key={i}
                  msg={msg}
                  isLast={i === chat.messages.length - 1}
                  onRegenerate={onRegenerate}
                />
              )
          )
        )}
      </div>
    </div>
  )
}
