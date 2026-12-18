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
    if (ref.current) renderMarkdown(ref.current, content)
  }, [content])

  return <div ref={ref} className={`msg-content ${streaming ? 'streaming' : ''} ${className}`} />
}
