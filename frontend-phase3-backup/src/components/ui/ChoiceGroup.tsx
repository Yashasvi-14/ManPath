import { useId } from 'react'
import { cn } from '@/lib/cn'

export interface Choice<T extends string> {
  value: T
  label?: string
}

interface ChoiceGroupProps<T extends string> {
  legend: string
  hint?: string
  error?: string
  name: string
  value: T | ''
  options: readonly Choice<T>[]
  onChange: (value: T) => void
  onBlur?: () => void
  /** Number of options per row from the `sm` breakpoint up. */
  columns?: 2 | 3 | 4
}

// Phones: pairs, except three options which stack so none is left alone on a row.
const columnClasses = {
  2: 'grid-cols-2',
  3: 'grid-cols-1 sm:grid-cols-3',
  4: 'grid-cols-2 sm:grid-cols-4',
} as const

/** A radio group drawn as selectable tiles. Native radios keep arrow-key behaviour free. */
export function ChoiceGroup<T extends string>({
  legend,
  hint,
  error,
  name,
  value,
  options,
  onChange,
  onBlur,
  columns = 2,
}: ChoiceGroupProps<T>) {
  const id = useId()
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(' ')

  return (
    <fieldset aria-describedby={describedBy || undefined} aria-invalid={error ? true : undefined} className="min-w-0">
      <legend className="mb-1.5 text-sm font-medium text-ink">{legend}</legend>
      <div className={cn('grid gap-2', columnClasses[columns])}>
        {options.map((option) => (
          <label key={option.value} className="relative block cursor-pointer">
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              onBlur={onBlur}
              className="peer sr-only"
            />
            <span
              className={cn(
                'flex min-h-11 items-center justify-center rounded-control border border-line-strong bg-surface px-3 py-2 text-center text-sm text-ink-soft transition-colors sm:min-h-10',
                'hover:border-ink-faint peer-checked:border-accent peer-checked:bg-accent-soft peer-checked:font-medium peer-checked:text-accent-ink',
                'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent',
                error && 'border-danger',
              )}
            >
              {option.label ?? option.value}
            </span>
          </label>
        ))}
      </div>
      {hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-sm text-ink-faint">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </fieldset>
  )
}
