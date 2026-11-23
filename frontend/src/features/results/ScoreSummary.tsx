import type { ReactNode } from 'react'
import { describeBaselineGap } from '@/features/results/baseline'
import { formatScore } from '@/config/score'
import { clamp, createRailScale } from '@/features/results/railScale'

interface ScoreSummaryProps {
  score: number
  /** The model's baseline estimate. Without it only the score is shown. */
  baseline: number | null
  /** Replaces the default baseline sentence under the score. */
  note?: ReactNode
}

/**
 * The estimate as a number, plus a rail showing where it sits relative to the baseline.
 *
 * The rail is *relative*: the baseline is the anchor and the marker's distance
 * from it is proportional to the gap. Unless a score scale has been
 * configured, no minimum or maximum is implied, so the rail has no end labels.
 */
export function ScoreSummary({ score, baseline, note }: ScoreSummaryProps) {
  const gap = baseline === null ? null : score - baseline

  return (
    <div>
      <p className="text-sm font-medium text-ink-soft">Estimated score</p>
      <p className="text-display mt-1 tabular-nums text-ink">{formatScore(score)}</p>
      <p className="mt-2 text-ink-soft">
        {note ?? (baseline !== null ? `That's ${describeBaselineGap(score, baseline)}.` : null)}
      </p>
      {baseline !== null && gap !== null ? <Rail score={score} baseline={baseline} gap={gap} /> : null}
    </div>
  )
}

function Rail({ score, baseline, gap }: { score: number; baseline: number; gap: number }) {
  const position = createRailScale([score], baseline)
  const baselineAt = position(baseline)
  const scoreAt = position(score)
  const label = `Your score of ${formatScore(score)} is ${describeBaselineGap(score, baseline)} of ${formatScore(baseline)}.`

  return (
    <div role="img" aria-label={label} className="relative mt-7 h-12 max-w-xl">
      <div className="absolute inset-x-0 top-3 h-1 rounded-full bg-line" />
      <div
        className={`absolute top-3 h-1 rounded-full ${gap >= 0 ? 'bg-raise' : 'bg-lower'}`}
        style={{ left: `${Math.min(baselineAt, scoreAt)}%`, width: `${Math.abs(scoreAt - baselineAt)}%` }}
      />
      <div className="absolute top-1 h-5 w-0.5 -translate-x-1/2 rounded-full bg-ink-faint" style={{ left: `${baselineAt}%` }} />
      <div
        className="absolute top-[2px] size-6 -translate-x-1/2 rounded-full border-4 border-surface bg-accent ring-1 ring-line-strong"
        style={{ left: `${scoreAt}%` }}
      />
      <span
        className="absolute top-8 -translate-x-1/2 whitespace-nowrap text-xs text-ink-faint"
        style={{ left: `${clamp(baselineAt, 14, 86)}%` }}
      >
        Baseline {formatScore(baseline)}
      </span>
    </div>
  )
}
