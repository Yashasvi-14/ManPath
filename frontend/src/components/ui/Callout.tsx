import type { LucideIcon } from 'lucide-react'
import { AlertCircle, Info } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

type Tone = 'info' | 'danger'

const tones: Record<Tone, { box: string; icon: LucideIcon; iconClass: string }> = {
  info: { box: 'bg-sunken', icon: Info, iconClass: 'text-ink-faint' },
  danger: { box: 'border border-danger/30 bg-danger-soft', icon: AlertCircle, iconClass: 'text-danger' },
}

/** An inline message. Errors are announced to assistive technology; info is not. */
export function Callout({ tone = 'info', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  const { box, icon: Icon, iconClass } = tones[tone]
  return (
    <div role={tone === 'danger' ? 'alert' : undefined} className={cn('flex items-start gap-2.5 rounded-control px-3.5 py-3 text-sm text-ink', box, className)}>
      <Icon aria-hidden className={cn('mt-0.5 size-4 shrink-0', iconClass)} />
      <div>{children}</div>
    </div>
  )
}
