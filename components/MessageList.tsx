'use client'
import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'
import {
  AudioLines, ArrowDown, ArrowUpRight, Check, Clock, Code2, Copy, GraduationCap,
  Lightbulb, PenLine, RotateCcw, Zap,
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
  { icon: Lightbulb, title: 'Explore an idea', sub: 'Why does the sky turn red at sunset?', prompt: 'Why does the sky turn red at sunset? Explain it with a simple example.' },
  { icon: PenLine, title: 'Draft a message', sub: 'Write a friendly follow-up email', prompt: 'Draft a short, friendly follow-up email after a job interview. Leave placeholders for names and details.' },
  { icon: Code2, title: 'Write code', sub: 'Build a Python countdown timer', prompt: 'Write a countdown timer in Python and show me how to run it.' },
  { icon: GraduationCap, title: 'Test my knowledge', sub: 'Quiz me on world geography', prompt: 'Give me a five-question world geography quiz. Ask one question at a time and wait for my answer.' },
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
    <section className="welcome animate-fade-in" aria-labelledby="welcome-title">
      <div className="valley workspace-view">
        <span className="workspace-label">X1 Chat &nbsp; / &nbsp; On this device</span>
        <h1 id="welcome-title">What’s on <em>your mind?</em></h1>
        <button type="button" className="yuri-quick" onClick={()=>document.querySelector<HTMLButtonElement>('[aria-label="Talk to Yuri"]')?.click()}>
          <AudioLines size={17}/> Talk to Yuri <kbd>Ctrl ⇧ Y</kbd>
        </button>
      </div>
      <div className="starter-caption">Conversation starters</div>
      <div className="starter-grid">
        {PROMPTS.map(({ icon: Icon, title, sub, prompt }) => (
          <button key={title} className="starter" onClick={() => fillPrompt(prompt)}>
            <Icon size={19} strokeWidth={1.7} />
            <span><strong>{title}</strong><small>{sub}</small></span>
            <ArrowUpRight size={15} />
          </button>
        ))}
      </div>
    </section>
  )
}

function UserMessage({ msg }: { msg: Message }) {
  return (
    <article className="flex animate-msg-in flex-col items-end gap-2">
      {msg.images && msg.images.length > 0 && (
        <div className="flex flex-wrap justify-end gap-2">
          {msg.images.map((src, i) => (
            <Image unoptimized width={200} height={160} style={{ width: "auto", height: "auto" }}
              key={i}
              src={src.startsWith('data:') ? src : 'data:image/png;base64,' + src}
              alt="Attached"
              className="max-h-40 max-w-[200px] rounded-xl border border-border/70 object-cover shadow-md"
            />
          ))}
        </div>
      )}
      <div className="max-w-[82%] select-text whitespace-pre-wrap break-words rounded-[20px] rounded-br-md bg-primary px-4 py-2.5 text-[14.5px] leading-relaxed text-primary-foreground shadow-md shadow-primary/15 ring-1 ring-white/10">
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
  const showPerf = useStore(s => s.settings.showPerf)
  const generating = useStore(s => s.generating)
  const isPending = isLast && generating && !msg.content
  const isStreaming = isLast && generating && !!msg.content
  const [copied, setCopied] = useState(false)

  async function copyText() {
    try {
      const chat=useStore.getState().chats.find(c=>c.id===useStore.getState().activeId)
      const node=document.querySelectorAll('main article').item(chat?.messages.indexOf(msg)??-1)
      await navigator.clipboard.writeText(node?.querySelector<HTMLElement>('.prose')?.innerText||msg.content.replace(/\*\*|__|^```.*$/gm,''))
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {window.alert('Clipboard unavailable. Select the answer and press Ctrl+C.')}
  }

  return (
    <article className="group grid animate-msg-in grid-cols-[32px_1fr] items-start gap-3">
      <Image unoptimized width={192} height={192}
        src="/icons/icon-192.png"
        alt=""
        className="mt-0.5 h-8 w-8 shrink-0 rounded-[10px] shadow-sm shadow-black/10 ring-1 ring-primary/20"
      />

      <div className="min-w-0 pt-0.5">
        <div className="mb-1.5 flex items-center gap-2">
          <span className="text-xs font-semibold tracking-tight text-foreground">X1 Chat</span>
          <Badge variant="outline" className="h-[18px] rounded-full border-border/60 px-1.5 text-[9px] font-medium">
            Local
          </Badge>
          {isStreaming && (
            <span className="text-[10.5px] font-medium text-muted-foreground/80">generating…</span>
          )}
        </div>

        {isPending ? (
          <TypingDots />
        ) : (
          <MarkdownContent content={msg.content} streaming={isStreaming} />
        )}

        {msg.stopped && (
          <p className="mt-2 inline-flex items-center rounded-full border border-border/60 bg-secondary/50 px-2 py-0.5 text-[11px] italic text-muted-foreground">
            Generation stopped.
          </p>
        )}

        {showPerf && msg.perf && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] font-medium tabular-nums text-muted-foreground">
            {msg.perf.tps ? (
              <span className="inline-flex items-center gap-1 rounded-md border border-border/50 bg-secondary/40 px-1.5 py-0.5">
                <Zap className="h-3 w-3 text-primary/80" />
                {msg.perf.tps.toFixed(1)} t/s
              </span>
            ) : null}
            {msg.perf.evalCount ? (
              <span className="inline-flex items-center gap-1 rounded-md border border-border/50 bg-secondary/40 px-1.5 py-0.5">
                <span className="text-[10px] text-muted-foreground/80">#</span>
                {msg.perf.evalCount} tokens
              </span>
            ) : null}
            {msg.perf.totalMs ? (
              <span className="inline-flex items-center gap-1 rounded-md border border-border/50 bg-secondary/40 px-1.5 py-0.5">
                <Clock className="h-3 w-3" />
                {(msg.perf.totalMs / 1000).toFixed(1)}s
              </span>
            ) : null}
          </div>
        )}

        {!generating && (
          <div className="mt-1.5 flex items-center gap-0.5 opacity-100 transition-opacity duration-150 focus-within:opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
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
  const { chats, activeId,generating } = useStore()
  const chat = chats.find(c => c.id === activeId) ?? null
  const ref = useRef<HTMLDivElement>(null)
  const atBottomRef = useRef(true)
  const [showJump, setShowJump] = useState(false)

  function handleScroll() {
    const el = ref.current
    if (!el) return
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight
    atBottomRef.current = distance < 120
    setShowJump(distance > 240)
  }

  // Follow new content only while the user is near the bottom.
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (atBottomRef.current) {
      el.scrollTop = el.scrollHeight
      setShowJump(false)
    }
  }, [chat?.messages])

  // Jump to the newest message when switching chats.
  useEffect(() => {
    atBottomRef.current = true
    setShowJump(false)
    const el = ref.current
    if (el) {
      requestAnimationFrame(() => {
        el.scrollTop = el.scrollHeight
      })
    }
  }, [activeId])

  function scrollToBottom() {
    const el = ref.current
    if (!el) return
    atBottomRef.current = true
    setShowJump(false)
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <span role="status" className="sr-only">{generating?"Generating reply":"Ready"}</span><div ref={ref} onScroll={handleScroll} className="flex-1 scroll-smooth overflow-y-auto">
        <div className="mx-auto flex min-h-full w-full max-w-[836px] flex-col gap-6 px-5 py-5 sm:px-8">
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

      {showJump && (
        <Button
          type="button"
          variant="secondary"
          size="icon"
          onClick={scrollToBottom}
          aria-label="Scroll to latest message"
          className="absolute bottom-4 left-1/2 z-10 h-9 w-9 -translate-x-1/2 animate-fade-in rounded-full border border-border/70 bg-card/90 shadow-lg shadow-black/25 backdrop-blur-xl"
        >
          <ArrowDown className="h-4 w-4" />
        </Button>
      )}
    </div>
  )
}
