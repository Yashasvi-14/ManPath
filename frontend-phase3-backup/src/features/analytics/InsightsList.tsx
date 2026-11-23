import { humanizeInsight } from '@/lib/features'

/** Backend-written observations. They carry no good/bad judgement, so they get no colour either. */
export function InsightsList({ insights }: { insights: string[] }) {
  return (
    <ul className="space-y-2.5">
      {insights.map((insight) => (
        <li key={insight} className="flex gap-3 text-ink-soft">
          <span aria-hidden className="mt-2.5 size-1.5 shrink-0 rounded-full bg-accent" />
          <span>{humanizeInsight(insight)}</span>
        </li>
      ))}
    </ul>
  )
}
