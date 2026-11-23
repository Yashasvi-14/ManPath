import { cn } from '@/lib/cn'

export const inputStyles = cn(
  'h-11 w-full rounded-control border border-line-strong bg-surface px-3 text-[0.9375rem] text-ink sm:h-10',
  'placeholder:text-ink-faint transition-colors',
  'hover:border-ink-faint focus-visible:border-accent focus-visible:outline-accent',
  'aria-[invalid=true]:border-danger disabled:cursor-not-allowed disabled:bg-sunken disabled:opacity-70',
)
