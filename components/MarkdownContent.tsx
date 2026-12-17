'use client'
import { useEffect, useRef } from 'react'
import { renderMarkdown } from '@/lib/markdown'

interface Props {
  content: string
  className?: string
}

export function MarkdownContent({ content, className = '' }: Props) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (ref.current) renderMarkdown(ref.current, content)
  }, [content])

  return <div ref={ref} className={`msg-content ${className}`} />
}
