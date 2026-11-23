import { Component, type ErrorInfo, type ReactNode } from 'react'
import { ErrorState } from '@/components/feedback/ErrorState'

interface Props {
  children: ReactNode
}

interface State {
  failed: boolean
}

/** Last line of defence: a render error shows a recoverable message, not a blank page. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[ManPath] Unhandled render error', error, info.componentStack)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="mx-auto flex min-h-dvh max-w-lg items-center px-4">
        <ErrorState
          title="Something went wrong"
          message="The page hit an unexpected problem. Reloading usually fixes it, and your saved data is safe."
          onRetry={() => window.location.reload()}
          retryLabel="Reload page"
          className="w-full"
        />
      </div>
    )
  }
}
