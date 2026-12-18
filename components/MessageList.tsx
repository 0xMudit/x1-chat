'use client'
import { useEffect, useRef } from 'react'
import { useStore } from '@/store'
import { MarkdownContent } from './MarkdownContent'
import type { Message, Chat } from '@/types'

interface Props {
  onRegenerate: () => void
}

function WelcomeScreen() {
  const prompts = [
    ['💡 Learn',    'Understand a complex idea',   'Explain a complex idea in simple terms.'],
    ['✍ Write',     'Draft, brainstorm or refine',  'Help me brainstorm ideas for a project.'],
    ['💻 Code',     'Debug and build software',     'Help me write a Python program.'],
    ['📚 Study',    'Practice with active recall',  'Create five active recall questions on a topic.'],
    ['🔍 Analyse',  'Break down data or arguments', 'Analyse the pros and cons of this idea:'],
    ['🌐 Translate','Multi-language tasks',          'Translate the following text to French:'],
  ]

  return (
    <div style={{ margin: 'auto', width: '100%', maxWidth: '600px', padding: '48px 0 24px', animation: 'fadeIn .4s var(--ease)' }}>
      <div style={{
        width: '56px', height: '56px',
        background: 'linear-gradient(135deg, var(--g-start), var(--g-end))',
        borderRadius: '18px', display: 'grid', placeItems: 'center',
        color: '#fff', fontSize: '18px', fontWeight: 800, letterSpacing: '-.5px',
        marginBottom: '24px', boxShadow: '0 8px 24px rgba(99,102,241,.3)',
      }}>X1</div>
      <h1 style={{ fontSize: 'clamp(24px, 3.5vw, 36px)', fontWeight: 800, letterSpacing: '-1.2px', lineHeight: 1.15, color: 'var(--text)', marginBottom: '8px' }}>
        What can I help with?
      </h1>
      <p style={{ fontSize: '14px', color: 'var(--text2)', marginBottom: '32px', lineHeight: 1.6 }}>
        Your private AI, running entirely on your machine.
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
        {prompts.map(([title, sub, prompt]) => (
          <button
            key={title}
            onClick={() => {
              const ta = document.getElementById('promptInput') as HTMLTextAreaElement | null
              if (ta) { ta.value = prompt; ta.focus(); ta.dispatchEvent(new Event('input', { bubbles: true })) }
            }}
            style={{
              background: 'var(--surface)', border: '1px solid var(--line)',
              borderRadius: 'var(--r-lg)', padding: '14px 15px', textAlign: 'left',
              cursor: 'pointer', transition: 'border-color .15s, background .15s, transform .1s',
            }}
          >
            <strong style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--text)', marginBottom: '3px' }}>{title}</strong>
            <small style={{ fontSize: '12px', color: 'var(--text2)' }}>{sub}</small>
          </button>
        ))}
      </div>
    </div>
  )
}

function UserMessage({ msg }: { msg: Message }) {
  return (
    <article style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', animation: 'msgIn .2s var(--ease)' }}>
      {msg.images && msg.images.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', justifyContent: 'flex-end', marginBottom: '6px' }}>
          {msg.images.map((src, i) => (
            <img key={i} src={src.startsWith('data:') ? src : 'data:image/png;base64,' + src} alt="Attached" style={{ maxWidth: '200px', maxHeight: '160px', objectFit: 'cover', borderRadius: 'var(--r-lg)', border: '1px solid var(--line2)' }} />
          ))}
        </div>
      )}
      <div style={{
        maxWidth: '76%',
        background: 'linear-gradient(135deg, var(--g-start), var(--g-end))',
        color: '#fff', padding: '11px 16px',
        borderRadius: '18px 18px 4px 18px',
        fontSize: '14px', lineHeight: 1.6,
        whiteSpace: 'pre-wrap', overflowWrap: 'anywhere',
        boxShadow: '0 4px 16px rgba(99,102,241,.25)',
      }}>
        {msg.content}
      </div>
    </article>
  )
}

function AssistantMessage({ msg, isLast, onRegenerate, chat }: { msg: Message; isLast: boolean; onRegenerate: () => void; chat: Chat }) {
  const generating = useStore(s => s.generating)
  const isPending = isLast && generating && !msg.content

  async function copyText() {
    try {
      await navigator.clipboard.writeText(msg.content)
    } catch {}
  }

  return (
    <article style={{ display: 'grid', gridTemplateColumns: '32px 1fr', gap: '12px', alignItems: 'start', animation: 'msgIn .2s var(--ease)' }}>
      <div style={{
        width: '32px', height: '32px', flexShrink: 0,
        borderRadius: 'var(--r-md)',
        background: 'linear-gradient(135deg, var(--g-start), var(--g-end))',
        color: '#fff', display: 'grid', placeItems: 'center',
        fontSize: '11px', fontWeight: 800, letterSpacing: '-.3px',
        boxShadow: '0 2px 8px rgba(99,102,241,.3)', marginTop: '2px',
      }}>X1</div>

      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--text2)', marginBottom: '7px', display: 'flex', alignItems: 'center', gap: '7px' }}>
          X1 Chat
          <span style={{ flex: 1, height: '1px', background: 'var(--line)', opacity: .5 }} />
        </div>

        {isPending ? (
          <span className="pending-indicator" style={{ color: 'var(--text3)', fontStyle: 'normal', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            Generating
          </span>
        ) : (
          <MarkdownContent content={msg.content} />
        )}

        {msg.stopped && (
          <div style={{ fontSize: '12px', color: 'var(--text3)', fontStyle: 'italic', marginTop: '6px' }}>Generation stopped.</div>
        )}

        {msg.perf && (
          <div style={{ marginTop: '10px', fontSize: '11px', color: 'var(--text3)', fontWeight: 500, display: 'flex', gap: '10px', alignItems: 'center' }}>
            <span style={{ display: 'inline-block', width: '5px', height: '5px', borderRadius: '50%', background: 'var(--accent)', opacity: .5 }} />
            {msg.perf.tps ? msg.perf.tps.toFixed(1) + ' t/s' : ''}
            {msg.perf.evalCount ? msg.perf.evalCount + ' tokens' : ''}
            {msg.perf.totalMs ? (msg.perf.totalMs / 1000).toFixed(1) + 's' : ''}
          </div>
        )}

        {!generating && (
          <div style={{ display: 'flex', gap: '4px', marginTop: '10px', opacity: 0 }} className="msg-actions">
            <button onClick={copyText} style={{ fontSize: '11.5px', color: 'var(--text3)', padding: '3px 10px', borderRadius: 'var(--r-sm)', border: '1px solid transparent', fontWeight: 500, background: 'none', cursor: 'pointer', transition: 'background .1s, border-color .1s, color .1s' }}>Copy</button>
            {isLast && (
              <button onClick={onRegenerate} style={{ fontSize: '11.5px', color: 'var(--text3)', padding: '3px 10px', borderRadius: 'var(--r-sm)', border: '1px solid transparent', fontWeight: 500, background: 'none', cursor: 'pointer' }}>Regenerate</button>
            )}
          </div>
        )}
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
        <div style={{ maxWidth: '780px', margin: '0 auto', padding: '32px 24px 24px', minHeight: '100%', display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <WelcomeScreen />
        </div>
      </div>
    )
  }

  return (
    <div ref={ref} style={{ flex: 1, overflowY: 'auto', scrollBehavior: 'smooth' }}>
      <style>{`.msg-actions { transition: opacity .15s; } article:hover .msg-actions { opacity: 1 !important; }`}</style>
      <div ref={msgRef} style={{ maxWidth: '780px', margin: '0 auto', padding: '32px 24px 24px', minHeight: '100%', display: 'flex', flexDirection: 'column', gap: '24px' }}>
        {chat.messages.map((msg, i) =>
          msg.role === 'user'
            ? <UserMessage key={i} msg={msg} />
            : <AssistantMessage key={i} msg={msg} isLast={i === chat.messages.length - 1} onRegenerate={onRegenerate} chat={chat} />
        )}
      </div>
    </div>
  )
}
