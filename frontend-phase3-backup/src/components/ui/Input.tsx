import type { InputHTMLAttributes, Ref } from 'react'
import { cn } from '@/lib/cn'
import { inputStyles } from '@/components/ui/inputStyles'

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  ref?: Ref<HTMLInputElement>
  /** A fixed suffix inside the field, such as "h per day". */
  unit?: string
}

export function Input({ className, unit, ...props }: InputProps) {
  if (!unit) return <input className={cn(inputStyles, className)} {...props} />
  return (
    <div className="relative">
      <input className={cn(inputStyles, 'pr-24', className)} {...props} />
      <span aria-hidden className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-ink-faint">
        {unit}
      </span>
    </div>
  )
}
