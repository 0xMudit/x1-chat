'use client'

import { ReactNode, useState, useEffect } from 'react'
import { AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/button'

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
      <div className="m-4 flex flex-col items-center gap-3 rounded-2xl border border-destructive/25 bg-destructive/10 p-6 text-center text-sm text-destructive">
        <AlertTriangle className="h-5 w-5" />
        <p>Something went wrong. The UI has recovered.</p>
        <Button variant="outline" size="sm" onClick={() => setState({ hasError: false })}>
          Try again
        </Button>
      </div>
    )
  }

  return children
}
