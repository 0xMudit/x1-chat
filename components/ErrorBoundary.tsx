'use client'

import { Component, createRef, Fragment, type ErrorInfo, type ReactNode } from 'react'
import { AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface ErrorBoundaryState {
  hasError: boolean
  attempt: number
}

interface ErrorBoundaryProps {
  children: ReactNode
  fallback?: ReactNode
  focusOnError?: boolean
  resetKey?: unknown
  onError?: (error: Error, info?: string) => void
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state = { hasError: false, attempt: 0 }
  private retryButton = createRef<HTMLButtonElement>()
  private customAlert = createRef<HTMLDivElement>()

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (this.props.focusOnError !== false) {
      const target = this.retryButton.current ?? this.customAlert.current
      target?.focus()
    }
    this.props.onError?.(error, info.componentStack ?? undefined)
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState(({ attempt }) => ({ hasError: false, attempt: attempt + 1 }))
    }
  }

  private retry = () => {
    this.setState(({ attempt }) => ({ hasError: false, attempt: attempt + 1 }))
  }

  render() {
    const { children, fallback } = this.props
    if (!this.state.hasError) {
      return <Fragment key={this.state.attempt}>{children}</Fragment>
    }

    if (fallback != null) {
      return <div role="alert" tabIndex={-1} ref={this.customAlert}>{fallback}</div>
    }

    return (
      <div role="alert" className="m-4 flex flex-col items-center gap-3 rounded-2xl border border-destructive/25 bg-destructive/10 p-6 text-center text-sm text-destructive">
        <AlertTriangle aria-hidden="true" className="h-5 w-5" />
        <p>Something went wrong.</p>
        <Button ref={this.retryButton} type="button" variant="outline" size="sm" onClick={this.retry}>
          Try again
        </Button>
      </div>
    )
  }
}
