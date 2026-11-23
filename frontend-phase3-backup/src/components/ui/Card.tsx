import type { HTMLAttributes } from 'react'
import { cn } from '@/lib/cn'

/** A bordered surface. Structure comes from borders and spacing, not shadows. */
export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('rounded-card border border-line bg-surface p-5 sm:p-6', className)} {...props} />
  )
}
