import type { Ref, SelectHTMLAttributes } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/cn'
import { inputStyles } from '@/components/ui/inputStyles'

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  ref?: Ref<HTMLSelectElement>
  placeholder?: string
}

/** Native select: best keyboard, screen-reader and mobile behaviour. */
export function Select({ className, placeholder, children, ...props }: SelectProps) {
  return (
    <div className="relative">
      <select className={cn(inputStyles, 'appearance-none pr-10', className)} {...props}>
        {placeholder ? (
          <option value="" disabled>
            {placeholder}
          </option>
        ) : null}
        {children}
      </select>
      <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-ink-faint" />
    </div>
  )
}
