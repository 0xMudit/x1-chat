'use client'
import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'
import {
  ArrowDown, ArrowUpRight, BarChart3, Check, Clock, Code2, Copy, GraduationCap, Languages,
  Lightbulb, PenLine, RotateCcw, Zap,
} from 'lucide-react'
import { useStore } from '@/store'
import { MarkdownContent } from './MarkdownContent'
import type { Message } from '@/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn, shortModelName } from '@/lib/utils'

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
  const online = useStore(s => s.online)
  const selectedModel = useStore(s => s.selectedModel)
  const modelLabel = selectedModel ? shortModelName(selectedModel) : ''

  return (
    <div className="m-auto w-full max-w-[780px] animate-fade-in px-1 pb-3 pt-3">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Image unoptimized width={192} height={192}
          src="/icons/icon-192.png"
          alt=""
          className="h-12 w-12 shrink-0 rounded-2xl shadow-xl shadow-primary/25 ring-1 ring-white/15"
        />
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-full border border-primary/30 bg-primary/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-primary">
            Beta
          </span>
          <span className="inline-flex max-w-[260px] items-center gap-1.5 rounded-full border border-border/60 bg-card/60 px-2.5 py-0.5 text-[10.5px] font-medium text-muted-foreground backdrop-blur-xl">
            <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', online ? 'bg-success' : 'bg-destructive')} />
            <span className="truncate">
              {online ? (modelLabel ? `Local · ${modelLabel}` : 'Local · Ready') : 'Connecting to Ollama…'}
            </span>
          </span>
        </div>
      </div>

      <h1 className="mb-1.5 text-[clamp(26px,3.5vw,36px)] font-bold leading-[1.08] tracking-[-0.035em] text-foreground">
        What can I help with?
      </h1>
      <p className="mb-6 max-w-md text-sm leading-relaxed text-muted-foreground">
        Your private AI, running entirely on your machine.
      </p>

      <div className="mb-2.5 flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/80">
        Start with a prompt
        <span className="h-px flex-1 bg-gradient-to-r from-border/80 to-transparent" />
      </div>

      <div className="suggestions grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {PROMPTS.map(({ icon: Icon, title, sub, prompt }) => (
          <button
            key={title}
            onClick={() => fillPrompt(prompt)}
            className="group relative flex flex-col items-start gap-1 overflow-hidden rounded-2xl border border-border/70 bg-card/70 p-3.5 text-left backdrop-blur-xl transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/30 hover:bg-card hover:shadow-xl hover:shadow-black/20 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
          >
            <span className="pointer-events-none absolute inset-x-0 -top-px h-px bg-gradient-to-r from-transparent via-primary/40 to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100" />
            <div className="mb-1 flex w-full items-center justify-between">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors duration-200 group-hover:bg-primary group-hover:text-primary-foreground">
                <Icon className="h-3.5 w-3.5" />
              </span>
              <ArrowUpRight className="h-3.5 w-3.5 -translate-x-0.5 translate-y-0.5 text-muted-foreground/50 opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:translate-y-0 group-hover:text-foreground/70 group-hover:opacity-100" />
            </div>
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
  const generating = useStore(s => s.generating)
  const isPending = isLast && generating && !msg.content
  const isStreaming = isLast && generating && !!msg.content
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
      <Image unoptimized width={192} height={192}
        src="/icons/icon-192.png"
        alt=""
        className="mt-0.5 h-8 w-8 shrink-0 rounded-[10px] shadow-sm shadow-primary/20 ring-1 ring-primary/20"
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

        {msg.perf && (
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
  const { chats, activeId } = useStore()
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
      <div ref={ref} onScroll={handleScroll} className="flex-1 scroll-smooth overflow-y-auto">
        <div className="mx-auto flex min-h-full w-full max-w-[800px] flex-col gap-6 px-4 pb-6 pt-6 sm:px-6">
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
