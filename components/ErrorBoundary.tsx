'use client'

import { Component, createRef, Fragment, useCallback, type ErrorInfo, type ReactNode } from 'react'
import { AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { focusAfterRender } from '@/lib/focus'
import {
  clearConversationFailure,
  clearStoredActiveChat,
  recordConversationFailure,
} from '@/lib/recovery'
import { useStore } from '@/store'

const HEALTHY_RESET_MS = 1000

interface ErrorBoundaryState {
  hasError: boolean
  blocked: boolean
  attempt: number
}

interface ErrorBoundaryProps {
  children: ReactNode
  fallback?: ReactNode
  focusOnError?: boolean
  resetKey?: unknown
  conversationId?: string | null
  clearOnHealthy?: boolean
  homeLabel?: string
  onHome?: () => void
  onError?: (error: Error, info?: string) => void
}

function clearSettingsHash() {
  if (typeof window !== 'undefined' && window.location.hash === '#settings') {
    window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
  }
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, blocked: false, attempt: 0 }
  private retryButton = createRef<HTMLButtonElement>()
  private homeButton = createRef<HTMLButtonElement>()
  private customAlert = createRef<HTMLDivElement>()
  private healthyTimer: ReturnType<typeof setTimeout> | null = null

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidMount() {
    this.scheduleHealthyReset()
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    this.cancelHealthyReset()
    const { conversationId, fallback, focusOnError, onError } = this.props

    let blocked = false
    if (fallback == null && conversationId) {
      blocked = recordConversationFailure(conversationId).blocked
    }

    if (blocked) {
      this.setState({ blocked: true }, () => {
        if (focusOnError !== false) this.homeButton.current?.focus()
      })
    } else if (focusOnError !== false) {
      const target = this.retryButton.current ?? this.homeButton.current ?? this.customAlert.current
      target?.focus()
    }

    onError?.(error, info.componentStack ?? undefined)
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps, prevState: ErrorBoundaryState) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState(({ attempt }) => ({ hasError: false, blocked: false, attempt: attempt + 1 }))
      return
    }
    if (
      (prevState.hasError && !this.state.hasError) ||
      prevProps.conversationId !== this.props.conversationId ||
      prevProps.resetKey !== this.props.resetKey ||
      prevProps.fallback !== this.props.fallback ||
      prevProps.clearOnHealthy !== this.props.clearOnHealthy
    ) {
      this.scheduleHealthyReset()
    }
  }

  componentWillUnmount() {
    this.cancelHealthyReset()
  }

  private cancelHealthyReset() {
    if (this.healthyTimer !== null) {
      clearTimeout(this.healthyTimer)
      this.healthyTimer = null
    }
  }

  private scheduleHealthyReset() {
    this.cancelHealthyReset()
    const { clearOnHealthy, conversationId, fallback } = this.props
    if (clearOnHealthy === false || fallback != null || !conversationId || this.state.hasError) return
    this.healthyTimer = setTimeout(() => {
      this.healthyTimer = null
      if (!this.state.hasError && this.props.conversationId === conversationId && this.props.clearOnHealthy !== false) {
        clearConversationFailure(conversationId)
      }
    }, HEALTHY_RESET_MS)
  }

  private retry = () => {
    this.setState(({ attempt }) => ({ hasError: false, blocked: false, attempt: attempt + 1 }))
  }

  private goHome = () => {
    this.cancelHealthyReset()
    clearStoredActiveChat()
    if (this.props.onHome) {
      this.props.onHome()
      this.setState(({ attempt }) => ({ hasError: false, blocked: false, attempt: attempt + 1 }))
      return
    }
    clearSettingsHash()
    this.setState(({ attempt }) => ({ hasError: false, blocked: false, attempt: attempt + 1 }))
    if (typeof window !== 'undefined' && window.location.pathname !== '/') {
      window.location.assign('/')
    }
  }

  render() {
    const { children, fallback, homeLabel } = this.props
    if (!this.state.hasError) {
      return <Fragment key={this.state.attempt}>{children}</Fragment>
    }

    if (fallback != null) {
      return <div role="alert" tabIndex={-1} ref={this.customAlert}>{fallback}</div>
    }

    const { blocked } = this.state

    return (
      <div role="alert" className="m-4 flex flex-col items-center gap-3 rounded-2xl border border-destructive/25 bg-destructive/10 p-6 text-center text-sm text-destructive">
        <AlertTriangle aria-hidden="true" className="h-5 w-5" />
        <p>
          {blocked
            ? 'This conversation failed repeatedly and will not reopen automatically.'
            : 'Something went wrong.'}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2">
          {!blocked && (
            <Button ref={this.retryButton} type="button" variant="outline" size="sm" onClick={this.retry}>
              Try again
            </Button>
          )}
          <Button
            ref={this.homeButton}
            type="button"
            variant={blocked ? 'default' : 'secondary'}
            size="sm"
            onClick={this.goHome}
          >
            {homeLabel ?? 'Back to home'}
          </Button>
        </div>
      </div>
    )
  }
}

export function AppErrorBoundary({ children }: { children: ReactNode }) {
  const activeId = useStore(s => s.activeId)
  const goHome = useCallback(() => {
    clearStoredActiveChat()
    useStore.getState().setActiveId(null)
    clearSettingsHash()
    if (typeof window !== 'undefined' && window.location.pathname !== '/') {
      window.location.assign('/')
      return
    }
    focusAfterRender('#promptInput')
  }, [])

  return (
    <ErrorBoundary conversationId={activeId} clearOnHealthy={false} onHome={goHome}>
      {children}
    </ErrorBoundary>
  )
}
