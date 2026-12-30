'use client'
import {nextQuestions} from '@/lib/dawn'
import {quiet,say} from '@/lib/voice'
import {useDesk} from '@/lib/workspace'
import { notify } from '@/lib/dialogs'
import Image from 'next/image'
import { useLayoutEffect, useRef, useState } from 'react'
import {
  ArrowDown, Check, Copy, ImageOff, RotateCcw, Volume2, Square, PenLine,
} from 'lucide-react'
import { useStore } from '@/store'
import { IMAGE_DATA_URL_RE } from '@/lib/validate'
import { ErrorBoundary } from './ErrorBoundary'
import { PluginResult } from './PluginResult'
import { MarkdownContent } from './MarkdownContent'
import type { Message } from '@/types'
import { X1Mark } from './X1Mark'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'


interface Props {
  onRegenerate: () => void
}

function PreviewUnavailable() {
  return (
    <div
      role="status"
      className="flex h-20 w-[200px] items-center justify-center gap-2 rounded-xl border border-border/70 bg-secondary/40 px-3 text-xs text-muted-foreground"
    >
      <ImageOff aria-hidden="true" className="h-4 w-4 shrink-0" />
      <span>Preview unavailable</span>
    </div>
  )
}

function isValidPreviewSrc(src: unknown): src is string {
  if (typeof src !== 'string') return false
  const trimmed = src.trim()
  if (!trimmed) return false
  if (trimmed.startsWith('data:')) {
    return IMAGE_DATA_URL_RE.test(trimmed) && trimmed.replace(IMAGE_DATA_URL_RE, '').length > 0
  }
  return true
}

function AttachmentPreview({ src, index }: { src: string; index: number }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  if (!isValidPreviewSrc(src) || failedSrc === src) return <PreviewUnavailable />
  const trimmed = src.trim()
  const resolved = trimmed.startsWith('data:') ? trimmed : 'data:image/png;base64,' + trimmed
  return (
    <ErrorBoundary focusOnError={false} resetKey={src} fallback={<PreviewUnavailable />}>
      <Image unoptimized width={200} height={160} style={{ width: 'auto', height: 'auto' }}
        src={resolved}
        alt={`Attached image ${index + 1}`}
        onError={() => setFailedSrc(src)}
        className="max-h-40 max-w-[200px] rounded-xl border border-border/70 object-cover shadow-md"
      />
    </ErrorBoundary>
  )
}

function UserMessage({ msg }: { msg: Message }) {
  return (
    <article className="flex animate-msg-in flex-col items-end gap-2">
      {msg.images && msg.images.length > 0 && (
        <div className="flex flex-wrap justify-end gap-2">
          {msg.images.map((src, i) => (
            <AttachmentPreview key={i} src={src} index={i} />
          ))}
        </div>
      )}
      <div className="user-message">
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
  const state = useStore(s => s.replies[s.activeId || ''])
  const generating = !!state
  const isPending = isLast && generating && !msg.content
  const isStreaming = isLast && generating && !!msg.content
  const [reading,setReading]=useState(false)
  const suggestions=useDesk(d=>d.suggestions)
  const [copied, setCopied] = useState(false)

  async function copyText() {
    try {
      const chat=useStore.getState().chats.find(c=>c.id===useStore.getState().activeId)
      const node=document.querySelectorAll('main article').item(chat?.messages.indexOf(msg)??-1)
      await navigator.clipboard.writeText(node?.querySelector<HTMLElement>('.prose')?.innerText||msg.content.replace(/\*\*|__|^```.*$/gm,''))
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {void notify('Clipboard unavailable','Select the answer and press Ctrl+C to copy it.')}
  }

  return (
    <article className="group assistant-message animate-msg-in">
      <div className="assistant-identity">
        <X1Mark />X1 Chat
        {isStreaming && <span role="status" className="sr-only">Generating…</span>}
      </div>
      <div className="min-w-0">
        {isPending ? (
          state==='queued'?<span role="status" className="text-sm text-muted-foreground">Queued · waiting for the previous reply</span>:<TypingDots />
        ) : (
          isStreaming ? <MarkdownContent content={msg.content} streaming /> : <PluginResult content={msg.content}/>
        )}

        {msg.stopped && (
          <p className="mt-2 inline-flex items-center rounded-full border border-border/60 bg-secondary/50 px-2 py-0.5 text-[11px] italic text-muted-foreground">
            Generation stopped.
          </p>
        )}

        {!generating && (
          <div className="reply-actions">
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
            <Button variant="ghost" size="icon-sm" aria-label="Open in Canvas" title="Open in Canvas" onClick={()=>window.dispatchEvent(new CustomEvent('x1-canvas',{detail:msg.content}))}><PenLine size={15}/></Button>
            <Button variant="ghost" size="icon-sm" aria-label={reading?'Stop reading':'Read aloud'} title={reading?'Stop reading':'Read aloud'} onClick={async()=>{
              quiet()
              if(reading){setReading(false);return}
              setReading(true)
              try{if(!await say(msg.content))void notify('Voice unavailable','Check Settings → Yuri for speech options.')}
              finally{setReading(false)}
            }}>{reading?<Square size={14}/>:<Volume2 size={15}/>}</Button>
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
            {showPerf && msg.perf && (
              <span className="reply-stats">
                {[
                  msg.perf.evalCount && msg.perf.evalCount + ' tokens',
                  msg.perf.tps && msg.perf.tps.toFixed(1) + ' t/s',
                  msg.perf.totalMs && (msg.perf.totalMs / 1000).toFixed(1) + 's',
                ].filter(Boolean).join(' · ')}
              </span>
            )}
          </div>
        )}
        {suggestions && isLast && !generating && !msg.stopped && <div className="flex flex-wrap gap-2" aria-label="Follow-up ideas">
          {nextQuestions(msg.content).map(text=><button key={text} type="button" className="rounded-xl border px-3 py-2 text-left text-xs text-muted-foreground hover:bg-accent hover:text-foreground" onClick={()=>window.dispatchEvent(new CustomEvent('x1-compose',{detail:text}))}>{text}</button>)}
        </div>}
      </div>
    </article>
  )
}

export function MessageList({ onRegenerate }: Props) {
  const { chats, activeId,replies } = useStore()
  const generating=!!replies[activeId||'']
  const chat = chats.find(c => c.id === activeId) ?? null
  const ref = useRef<HTMLDivElement>(null)
  const atBottomRef = useRef(true)
  const [showJump, setShowJump] = useState(false)

  function handleScroll() {
    const el = ref.current
    if (!el) return
    const bottom = el.scrollHeight - el.scrollTop - el.clientHeight <= 3
    atBottomRef.current = bottom
    setShowJump(!bottom)
  }

  function scrollToBottom() {
    const el = ref.current
    if (!el || !el.clientHeight) return
    atBottomRef.current = true
    setShowJump(false)
    el.scrollTop = el.scrollHeight
  }

  useLayoutEffect(() => {
    atBottomRef.current = true
    setShowJump(false)
    scrollToBottom()
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const resize = new ResizeObserver(() => {
      if (!el.clientHeight) return
      if (atBottomRef.current) scrollToBottom()
      else handleScroll()
    })
    resize.observe(el)
    if (el.firstElementChild) resize.observe(el.firstElementChild)
    return () => resize.disconnect()
  }, [activeId])

  useLayoutEffect(() => {
    if (atBottomRef.current) scrollToBottom()
  }, [chat?.messages])

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <span role="status" className="sr-only">{generating?"Generating reply":"Ready"}</span><div ref={ref} onScroll={handleScroll} onWheel={e=>{if(e.deltaY<0 && e.currentTarget.scrollTop>3)atBottomRef.current=false}} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto flex min-h-full w-full max-w-[804px] flex-col gap-6 px-5 py-7 sm:px-8">
          {chat?.messages.map((msg, i) =>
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
          )}
        </div>
      </div>

      {showJump && (
        <Button
          type="button"
          variant="secondary"
          size="icon"
          onClick={scrollToBottom}
          title="Jump to latest" aria-label="Scroll to latest message"
          className="absolute bottom-4 left-1/2 z-10 h-9 w-9 -translate-x-1/2 animate-fade-in rounded-full border border-border/70 bg-card/90 shadow-lg shadow-black/25 backdrop-blur-xl"
        >
          <ArrowDown className="h-4 w-4" />
        </Button>
      )}
    </div>
  )
}
