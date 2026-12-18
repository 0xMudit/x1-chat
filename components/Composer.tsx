'use client'
import { useRef, useState, useEffect } from 'react'
import { useStore } from '@/store'
import { estimateTokens, formatTokenCount } from '@/lib/utils'
import { MAX_IMAGES } from '@/lib/validate'

const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif']
const MAX_IMAGE_BYTES = 5 * 1024 * 1024

interface Props {
  onSubmit: (text: string, images: string[]) => void
  onStop: () => void
}

export function Composer({ onSubmit, onStop }: Props) {
  const { generating, online, chats, activeId } = useStore()
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [attachments, setAttachments] = useState<{ dataUrl: string; name: string }[]>([])
  const [attachError, setAttachError] = useState('')
  const [tokenCount, setTokenCount] = useState('0 tok')

  useEffect(() => {
    // Update token count
    const ta = textareaRef.current
    if (!ta) return
    const chat = chats.find(c => c.id === activeId)
    let total = estimateTokens(ta.value)
    if (chat) chat.messages.forEach(m => { total += estimateTokens(m.content || '') })
    setTokenCount(formatTokenCount(total))
  })

  function resize() {
    const ta = textareaRef.current
    if (!ta) return
    ta.style.height = 'auto'
    ta.style.height = Math.min(ta.scrollHeight, 200) + 'px'
  }

  async function addImages(files: FileList | File[]) {
    const next = [...attachments]
    let error = ''
    for (const f of Array.from(files)) {
      if (!ALLOWED_IMAGE_TYPES.includes(f.type)) {
        error = `${f.name}: only PNG, JPEG, WebP, or GIF images are allowed.`
        continue
      }
      if (f.size > MAX_IMAGE_BYTES) {
        error = `${f.name}: image is larger than 5 MB.`
        continue
      }
      if (next.length >= MAX_IMAGES) {
        error = `You can attach at most ${MAX_IMAGES} images.`
        break
      }
      try {
        const dataUrl = await new Promise<string>((res, rej) => {
          const reader = new FileReader()
          reader.onload = () => res(reader.result as string)
          reader.onerror = rej
          reader.readAsDataURL(f)
        })
        next.push({ dataUrl, name: f.name })
      } catch {
        error = `${f.name}: could not read the file.`
      }
    }
    setAttachments(next)
    setAttachError(error)
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const ta = textareaRef.current
    if (!ta) return
    const text = ta.value.trim()
    if (!text || generating || !online) return
    const images = attachments.map(a => a.dataUrl)
    onSubmit(text, images)
    ta.value = ''
    resize()
    setAttachments([])
    setAttachError('')
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      const form = e.currentTarget.closest('form')
      form?.requestSubmit()
    }
  }

  return (
    <div style={{ flexShrink: 0, padding: '8px 20px 14px', background: 'linear-gradient(180deg, transparent, var(--bg) 72%)' }}>
      {attachError && (
        <div style={{ maxWidth: '760px', margin: '0 auto 8px', fontSize: '12px', color: 'var(--danger)' }}>
          {attachError}
        </div>
      )}
      {attachments.length > 0 && (
        <div style={{
          maxWidth: '760px', margin: '0 auto 8px',
          display: 'flex', flexWrap: 'wrap', gap: '8px', padding: '9px 10px',
          background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 'var(--r-lg)',
          backdropFilter: 'blur(12px)', boxShadow: 'var(--shadow-md)',
        }}>
          {attachments.map((att, i) => (
            <div key={i} style={{ position: 'relative' }}>
              <img src={att.dataUrl} alt={att.name} style={{ width: '68px', height: '68px', objectFit: 'cover', borderRadius: 'var(--r-md)', border: '2px solid var(--accent-bd)', display: 'block' }} />
              <button onClick={() => setAttachments(prev => prev.filter((_, j) => j !== i))} style={{
                position: 'absolute', top: '-6px', right: '-6px',
                width: '18px', height: '18px', borderRadius: '50%',
                background: 'var(--danger)', color: '#fff',
                fontSize: '11px', display: 'grid', placeItems: 'center',
                cursor: 'pointer', border: 'none', lineHeight: 1,
              }}>×</button>
            </div>
          ))}
        </div>
      )}

      <form id="chatForm" onSubmit={handleSubmit} style={{ maxWidth: '760px', margin: 'auto' }}>
        <div
          className="qq-composer"
          style={{
            display: 'flex', alignItems: 'flex-end', gap: '6px',
            background: 'var(--surface)', border: '1px solid var(--line2)',
            borderRadius: '22px', padding: '10px 10px 8px 12px',
            backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)',
            boxShadow: 'var(--shadow-md)',
          }}
          onDragOver={e => { e.preventDefault() }}
          onDrop={e => { e.preventDefault(); addImages(e.dataTransfer.files) }}
        >
          <label className="qq-icon-btn" style={{ cursor: 'pointer', flexShrink: 0, width: '36px', height: '36px', borderRadius: '12px', display: 'grid', placeItems: 'center', color: 'var(--text3)', marginBottom: '1px' }} title="Attach image">
            <svg width="17" height="17" viewBox="0 0 17 17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14.5 10.5v2a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2"/>
              <path d="M11 2h4v4M15 2l-5.5 5.5"/>
            </svg>
            <input ref={fileInputRef} type="file" accept="image/*" multiple hidden onChange={e => { if (e.target.files) addImages(e.target.files) }} />
          </label>

          <textarea
            id="promptInput"
            ref={textareaRef}
            rows={1}
            placeholder="Message X1 Chat…"
            onInput={resize}
            onKeyDown={handleKeyDown}
            style={{
              flex: 1, resize: 'none', border: 'none', background: 'none',
              minHeight: '42px', maxHeight: '200px',
              padding: '7px 4px', outline: 'none',
              fontSize: '14.5px', lineHeight: 1.6, color: 'var(--text)',
            }}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', maxWidth: '760px', margin: '8px auto 0', padding: '0 4px' }}>
          <span style={{ fontSize: '11px', color: 'var(--text3)', letterSpacing: '.1px' }}>Enter send · Shift+Enter new line · Ctrl+/ shortcuts</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text3)', background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: '99px', padding: '3px 9px', letterSpacing: '.1px' }}>{tokenCount}</span>
            {generating ? (
              <button
                type="button"
                onClick={onStop}
                style={{
                  width: '38px', height: '38px', flexShrink: 0, borderRadius: '12px',
                  background: 'linear-gradient(135deg, #fb7185, #e11d48)',
                  color: '#fff', display: 'grid', placeItems: 'center',
                  border: '1px solid rgba(255,255,255,.15)', cursor: 'pointer',
                  boxShadow: '0 6px 18px rgba(225,29,72,.35)',
                }}
                aria-label="Stop generation"
              >
                <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor"><rect width="12" height="12" rx="2"/></svg>
              </button>
            ) : (
              <button
                type="submit"
                disabled={!online}
                className="qq-send-btn"
                style={{
                  width: '38px', height: '38px', flexShrink: 0, borderRadius: '12px',
                  background: 'linear-gradient(135deg, var(--g-start), var(--g-end))',
                  color: '#fff', display: 'grid', placeItems: 'center',
                  border: '1px solid rgba(255,255,255,.16)', cursor: online ? 'pointer' : 'not-allowed',
                  boxShadow: 'var(--shadow-glow)',
                  opacity: online ? 1 : .5,
                }}
                aria-label="Send message"
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                  <path d="M8 13V3M3 8l5-5 5 5"/>
                </svg>
              </button>
            )}
          </div>
        </div>
      </form>

      <div style={{ textAlign: 'center', fontSize: '10.5px', color: 'var(--text3)', marginTop: '9px', letterSpacing: '.15px' }}>
        Runs entirely on your device via Ollama · Responses may be inaccurate
      </div>
    </div>
  )
}
