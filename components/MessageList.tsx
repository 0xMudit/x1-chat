'use client'
import { useEffect, useRef } from 'react'
import { useStore } from '@/store'
import { MarkdownContent } from './MarkdownContent'
import type { Message } from '@/types'

interface Props {
  onRegenerate: () => void
}

function WelcomeScreen() {
  const prompts = [
    { icon: '✦', title: 'Learn',     sub: 'Understand a complex idea',    prompt: 'Explain a complex idea in simple terms.' },
    { icon: '✎', title: 'Write',     sub: 'Draft, brainstorm or refine',  prompt: 'Help me brainstorm ideas for a project.' },
    { icon: '</>', title: 'Code',    sub: 'Debug and build software',     prompt: 'Help me write a Python program.' },
    { icon: '◎', title: 'Study',     sub: 'Practice with active recall',  prompt: 'Create five active recall questions on a topic.' },
    { icon: '◈', title: 'Analyse',   sub: 'Break down data or arguments', prompt: 'Analyse the pros and cons of this idea:' },
    { icon: '⇄', title: 'Translate', sub: 'Multi-language tasks',         prompt: 'Translate the following text to French:' },
  ]

  return (
    <div style={{ margin: 'auto', width: '100%', maxWidth: '680px', padding: '40px 0 24px', animation: 'fadeIn .45s var(--ease)' }}>
      <div style={{
        width: '60px', height: '60px',
        background: 'linear-gradient(135deg, var(--g-start), var(--g-end))',
        borderRadius: '19px', display: 'grid', placeItems: 'center',
        color: '#fff', fontSize: '19px', fontWeight: 800, letterSpacing: '-.5px',
        marginBottom: '26px',
        boxShadow: 'var(--shadow-glow), inset 0 1px 0 rgba(255,255,255,.28)',
      }}>X1</div>
      <h1 className="qq-gradient-text" style={{ fontSize: 'clamp(26px, 4vw, 40px)', fontWeight: 800, letterSpacing: '-1.4px', lineHeight: 1.1, marginBottom: '10px' }}>
        What can I help with?
      </h1>
      <p style={{ fontSize: '14.5px', color: 'var(--text2)', marginBottom: '34px', lineHeight: 1.65, maxWidth: '460px' }}>
        Your private AI, running entirely on your machine.
      </p>
      <div className="suggestions" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
        {prompts.map(({ icon, title, sub, prompt }) => (
          <button
            key={title}
            className="qq-prompt-card"
            onClick={() => {
              const ta = document.getElementById('promptInput') as HTMLTextAreaElement | null
              if (ta) { ta.value = prompt; ta.focus(); ta.dispatchEvent(new Event('input', { bubbles: true })) }
            }}
            style={{ padding: '16px', textAlign: 'left', cursor: 'pointer' }}
          >
            <span style={{
              width: '28px', height: '28px', borderRadius: '9px', display: 'grid', placeItems: 'center',
              background: 'var(--accent-lo)', border: '1px solid var(--accent-bd)',
              color: 'var(--accent)', fontSize: '12px', fontWeight: 700, marginBottom: '11px',
            }}>{icon}</span>
            <strong style={{ display: 'block', fontSize: '13.5px', fontWeight: 650, color: 'var(--text)', marginBottom: '3px', letterSpacing: '-.1px' }}>{title}</strong>
            <small style={{ fontSize: '12px', color: 'var(--text2)', lineHeight: 1.45, display: 'block' }}>{sub}</small>
          </button>
        ))}
      </div>
    </div>
  )
}

function UserMessage({ msg }: { msg: Message }) {
  return (
    <article style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', animation: 'msgIn .22s var(--ease)' }}>
      {msg.images && msg.images.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'flex-end', marginBottom: '8px' }}>
          {msg.images.map((src, i) => (
            <img key={i} src={src.startsWith('data:') ? src : 'data:image/png;base64,' + src} alt="Attached" style={{ maxWidth: '200px', maxHeight: '160px', objectFit: 'cover', borderRadius: 'var(--r-lg)', border: '1px solid var(--line2)', boxShadow: 'var(--shadow-sm)' }} />
          ))}
        </div>
      )}
      <div style={{
        maxWidth: '78%',
        background: 'linear-gradient(135deg, var(--g-start), var(--g-end))',
        color: '#fff', padding: '11px 16px',
        borderRadius: '18px 18px 6px 18px',
        fontSize: '14.5px', lineHeight: 1.65,
        whiteSpace: 'pre-wrap', overflowWrap: 'anywhere',
        boxShadow: 'var(--shadow-glow), inset 0 1px 0 rgba(255,255,255,.18)',
        border: '1px solid rgba(255,255,255,.12)',
      }}>
        {msg.content}
      </div>
    </article>
  )
}

function AssistantMessage({ msg, isLast, onRegenerate }: { msg: Message; isLast: boolean; onRegenerate: () => void }) {
  const generating = useStore(s => s.generating)
  const isPending = isLast && generating && !msg.content

  async function copyText() {
    try {
      await navigator.clipboard.writeText(msg.content)
    } catch {}
  }

  return (
    <article style={{ display: 'grid', gridTemplateColumns: '36px 1fr', gap: '13px', alignItems: 'start', animation: 'msgIn .22s var(--ease)' }}>
      <div style={{
        width: '36px', height: '36px', flexShrink: 0,
        borderRadius: '12px',
        background: 'linear-gradient(135deg, var(--g-start), var(--g-end))',
        color: '#fff', display: 'grid', placeItems: 'center',
        fontSize: '11.5px', fontWeight: 800, letterSpacing: '-.3px',
        boxShadow: 'var(--shadow-glow), inset 0 1px 0 rgba(255,255,255,.25)', marginTop: '2px',
      }}>X1</div>

      <div style={{ minWidth: 0 }}>
        <div style={{
          background: 'var(--surface)',
          border: '1px solid var(--line)',
          borderRadius: '6px 18px 18px 18px',
          padding: '14px 18px 12px',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
            <span style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--text)', letterSpacing: '-.1px' }}>X1 Chat</span>
            <span style={{
              fontSize: '8.5px', fontWeight: 700, letterSpacing: '1.3px', textTransform: 'uppercase',
              color: 'var(--accent)', background: 'var(--accent-lo)', border: '1px solid var(--accent-bd)',
              borderRadius: '99px', padding: '2px 7px',
            }}>Local</span>
            <span style={{ flex: 1, height: '1px', background: 'var(--line)' }} />
          </div>

          {isPending ? (
            <span className="pending-indicator" style={{ color: 'var(--text3)', fontStyle: 'normal', display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '13.5px' }}>
              Generating
            </span>
          ) : (
            <MarkdownContent content={msg.content} />
          )}

          {msg.stopped && (
            <div style={{ fontSize: '12px', color: 'var(--text3)', fontStyle: 'italic', marginTop: '8px' }}>Generation stopped.</div>
          )}

          {msg.perf && (
            <div style={{ marginTop: '12px', paddingTop: '10px', borderTop: '1px solid var(--line)', fontSize: '11px', color: 'var(--text3)', fontWeight: 500, display: 'flex', gap: '10px', alignItems: 'center' }}>
              <span style={{ display: 'inline-block', width: '5px', height: '5px', borderRadius: '50%', background: 'var(--accent)', opacity: .7 }} />
              {msg.perf.tps ? msg.perf.tps.toFixed(1) + ' t/s' : ''}
              {msg.perf.evalCount ? msg.perf.evalCount + ' tokens' : ''}
              {msg.perf.totalMs ? (msg.perf.totalMs / 1000).toFixed(1) + 's' : ''}
            </div>
          )}

          {!generating && (
            <div style={{ display: 'flex', gap: '6px', marginTop: '12px', opacity: 0 }} className="msg-actions">
              <button onClick={copyText} className="qq-chip" style={{ fontSize: '11.5px', color: 'var(--text3)', padding: '4px 11px', borderRadius: '99px', border: '1px solid var(--line)', fontWeight: 500, background: 'transparent', cursor: 'pointer' }}>Copy</button>
              {isLast && (
                <button onClick={onRegenerate} className="qq-chip" style={{ fontSize: '11.5px', color: 'var(--text3)', padding: '4px 11px', borderRadius: '99px', border: '1px solid var(--line)', fontWeight: 500, background: 'transparent', cursor: 'pointer' }}>Regenerate</button>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  )
}

export function MessageList({ onRegenerate }: Props) {
  const { chats, activeId } = useStore()
  const chat  = chats.find(c => c.id === activeId) ?? null
  const ref   = useRef<HTMLDivElement>(null)
  const msgRef = useRef<HTMLDivElement>(null)

  // Scroll to bottom on new content
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 300
    if (near) el.scrollTop = el.scrollHeight
  })

  if (!chat || !chat.messages.length) {
    return (
      <div ref={ref} style={{ flex: 1, overflowY: 'auto', scrollBehavior: 'smooth' }}>
        <div style={{ maxWidth: '820px', margin: '0 auto', padding: '32px 24px 24px', minHeight: '100%', display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <WelcomeScreen />
        </div>
      </div>
    )
  }

  return (
    <div ref={ref} style={{ flex: 1, overflowY: 'auto', scrollBehavior: 'smooth' }}>
      <style>{`.msg-actions { transition: opacity .15s; } article:hover .msg-actions { opacity: 1 !important; }`}</style>
      <div ref={msgRef} style={{ maxWidth: '820px', margin: '0 auto', padding: '32px 24px 24px', minHeight: '100%', display: 'flex', flexDirection: 'column', gap: '26px' }}>
        {chat.messages.map((msg, i) =>
          msg.role === 'user'
            ? <UserMessage key={i} msg={msg} />
            : <AssistantMessage key={i} msg={msg} isLast={i === chat.messages.length - 1} onRegenerate={onRegenerate} />
        )}
      </div>
    </div>
  )
}
