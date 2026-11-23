import { Info } from 'lucide-react'
import { cn } from '@/lib/cn'

interface DisclaimerProps {
  /** Shorter copy for tight spaces such as the chat composer. */
  compact?: boolean
  className?: string
}

export function Disclaimer({ compact = false, className }: DisclaimerProps) {
  return (
    <p
      className={cn(
        'flex items-start gap-2.5 rounded-control bg-sunken px-3.5 py-3 text-sm text-ink-soft',
        className,
      )}
    >
      <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-ink-faint" />
      <span>
        {compact
          ? 'Estimates based on patterns in data, not a diagnosis or medical advice.'
          : "ManPath gives informational estimates based on patterns in a dataset. It isn't a clinical assessment or a diagnosis, and it can't replace advice from a health professional."}
      </span>
    </p>
  )
}
