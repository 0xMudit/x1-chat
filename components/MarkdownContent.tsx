'use client'
import { useEffect, useRef } from 'react'
import 'katex/dist/katex.min.css'
import { renderMarkdown } from '@/lib/markdown'

interface Props {
  content: string
  className?: string
  streaming?: boolean
}

export function MarkdownContent({ content, className = '', streaming = false }: Props) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const root = ref.current
    if (!root) return
    renderMarkdown(root, content)

    const blocks = Array.from(root.querySelectorAll('.code-block-wrap > pre'), pre => {
      const hint = document.createElement('span')
      hint.className = 'code-scroll-hint'
      hint.textContent = '↔ Scroll'
      pre.before(hint)
      return { pre, hint }
    })
    if (!blocks.length) return

    const update = () => {
      for (const { pre, hint } of blocks) {
        hint.hidden = pre.scrollWidth <= pre.clientWidth
        if (hint.hidden) pre.removeAttribute('tabindex')
        else pre.setAttribute('tabindex', '0')
      }
    }
    update()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(update)
    for (const { pre } of blocks) observer.observe(pre)
    return () => observer.disconnect()
  }, [content])

  return <div ref={ref} className={`msg-content ${streaming ? 'streaming' : ''} ${className}`} />
}
