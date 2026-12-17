'use client'

import { ReactNode, useState, useEffect } from 'react'

type ErrorBoundaryState = hasError: boolean; fallbackError?: string

interface ErrorBoundaryProps {
  children: ReactNode
  fallback?: ReactNode
  onError?: (error: Error, info?: string) => void
}

export function ErrorBoundary({ children, fallback, onError }: ErrorBoundaryProps) {
  const [hasError, setHasError] = useState(false)
  const [fallbackError, setFallbackError] = useState<string | undefined>(undefined)

  useEffect(() => {
    if (hasError && onError) {
      onError(new Error(fallbackError || 'Unknown error'), 'componentDidCatch')
    }
  }, [hasError, onError, fallbackError])

  let childNode: ReactNode = children
  if (hasError) {
    childNode = fallback || (
      <div style={{
        padding: '20px',
        background: 'var(--danger-lo)',
        border: '1px solid rgba(248,113,113,.25)',
        borderRadius: 'var(--r-md)',
        color: 'var(--danger)',
        textAlign: 'center',
      }}>
        <p>Something went wrong. The UI has recovered.</p>
        <button
          onClick={() => setHasError(false)}
          style={{
            marginTop: '10px',
            padding: '8px 16px',
            background: 'var(--accent)',
            color: '#fff',
            border: 'none',
            borderRadius: 'var(--r-sm)',
            cursor: 'pointer',
          }}
        >
          Try again
        </button>
      </div>
    )
  }

  return <childNode as={children.type} />
}