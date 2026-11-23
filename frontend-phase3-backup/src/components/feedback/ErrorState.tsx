import { AlertCircle, RotateCw } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/cn'

interface ErrorStateProps {
  title?: string
  /** Say what happened and what to do next. */
  message: string
  onRetry?: () => void
  retryLabel?: string
  className?: string
}

export function ErrorState({
  title = "This didn't load",
  message,
  onRetry,
  retryLabel = 'Try again',
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-start gap-3 rounded-card border border-danger/30 bg-danger-soft p-5 sm:p-6',
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <AlertCircle aria-hidden className="mt-0.5 size-5 shrink-0 text-danger" />
        <div>
          <h2 className="text-heading text-ink">{title}</h2>
          <p className="mt-1 text-ink-soft">{message}</p>
        </div>
      </div>
      {onRetry ? (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          <RotateCw aria-hidden className="size-3.5" />
          {retryLabel}
        </Button>
      ) : null}
    </div>
  )
}
