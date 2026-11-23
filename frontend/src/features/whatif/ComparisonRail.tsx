import { formatScore } from '@/config/score'
import { clamp, createRailScale } from '@/features/results/railScale'
import { describeBaselineGap } from '@/features/results/baseline'

interface ComparisonRailProps {
  baseline: number
  current: number
  hypothetical: number
}

/** Baseline tick, the latest real score (solid) and the hypothetical one (hollow, dashed). Relative, like ScoreSummary's rail. */
export function ComparisonRail({ baseline, current, hypothetical }: ComparisonRailProps) {
  const position = createRailScale([current, hypothetical], baseline)
  const baselineAt = position(baseline)
  const currentAt = position(current)
  const hypotheticalAt = position(hypothetical)

  const label =
    `Your latest assessment, ${formatScore(current)}, is ${describeBaselineGap(current, baseline)} of ${formatScore(baseline)}. ` +
    `The hypothetical score, ${formatScore(hypothetical)}, is ${describeBaselineGap(hypothetical, baseline)}.`

  return (
    <div>
      <div role="img" aria-label={label} className="relative mt-4 h-12">
        <div className="absolute inset-x-0 top-3 h-1 rounded-full bg-line" />
        <div className="absolute top-1 h-5 w-0.5 -translate-x-1/2 rounded-full bg-ink-faint" style={{ left: `${baselineAt}%` }} />
        <span className="absolute top-8 -translate-x-1/2 whitespace-nowrap text-xs text-ink-faint" style={{ left: `${clamp(baselineAt, 14, 86)}%` }}>
          Baseline {formatScore(baseline)}
        </span>
        <div
          className="absolute top-[2px] size-6 -translate-x-1/2 rounded-full border-4 border-surface bg-accent ring-1 ring-line-strong"
          style={{ left: `${currentAt}%` }}
        />
        <div
          className="absolute top-[2px] size-6 -translate-x-1/2 rounded-full border-2 border-dashed border-lower bg-surface"
          style={{ left: `${hypotheticalAt}%` }}
        />
      </div>
      <ul className="mt-1 flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink-soft">
        <li className="inline-flex items-center gap-1.5">
          <span aria-hidden className="size-3 rounded-full bg-accent" /> Your latest assessment
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span aria-hidden className="size-3 rounded-full border-2 border-dashed border-lower" /> Hypothetical
        </li>
      </ul>
    </div>
  )
}
