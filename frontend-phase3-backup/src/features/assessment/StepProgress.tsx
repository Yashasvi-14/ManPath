import { cn } from '@/lib/cn'

interface StepProgressProps {
  titles: readonly string[]
  current: number
}

export function StepProgress({ titles, current }: StepProgressProps) {
  return (
    <nav aria-label="Assessment progress" className="mb-6">
      <p className="mb-3 text-sm text-ink-soft">
        <span className="font-medium text-ink">
          Step {current + 1} of {titles.length}
        </span>
        <span aria-hidden> · </span>
        {titles[current]}
      </p>
      <ol className="grid gap-2" style={{ gridTemplateColumns: `repeat(${titles.length}, minmax(0, 1fr))` }}>
        {titles.map((title, index) => (
          <li
            key={title}
            aria-current={index === current ? 'step' : undefined}
            className={cn('h-1 rounded-full transition-colors', index <= current ? 'bg-accent' : 'bg-line')}
          >
            <span className="sr-only">
              {title}
              {index < current ? ' (done)' : ''}
            </span>
          </li>
        ))}
      </ol>
    </nav>
  )
}
