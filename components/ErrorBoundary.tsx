'use client'

import { ReactNode, useState, useEffect } from 'react'

interface ErrorBoundaryState {
  hasError: boolean
  fallbackError?: string | null
}

interface ErrorBoundaryProps {
  children: ReactNode
  fallback?: ReactNode
  onError?: (error: Error, info?: string) => void
}

export function ErrorBoundary({ children, fallback, onError }: ErrorBoundaryProps) {
  const [state, setState] = useState<ErrorBoundaryState>({ hasError: false })

  useEffect(() => {
    if (state.hasError && onError) {
      onError(new Error(state.fallbackError || 'Unknown error'), 'componentDidCatch')
    }
  }, [state.hasError, onError, state.fallbackError])

  if (state.hasError) {
    return fallback || (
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
          onClick={() => setState({ hasError: false }) }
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

  return children
}