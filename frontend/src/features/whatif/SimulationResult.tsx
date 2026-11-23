import { FlaskConical } from 'lucide-react'
import type { AssessmentResponse, PredictionRequest, SimulationResponse } from '@/api/types'
import { Badge } from '@/components/ui/Badge'
import { Callout } from '@/components/ui/Callout'
import { formatScore } from '@/config/score'
import { ComparisonRail } from '@/features/whatif/ComparisonRail'
import { describeChanges } from '@/features/whatif/editable'
import { featureLabel, formatFeatureValue } from '@/lib/features'
import { describeGap } from '@/features/whatif/describeGap'
import { formatDate } from '@/lib/format'
import { cn } from '@/lib/cn'

interface SimulationResultProps {
  original: AssessmentResponse
  originalRequest: PredictionRequest
  request: PredictionRequest
  simulation: SimulationResponse
  /** True while the shown result is for earlier inputs and a newer one is loading. */
  updating: boolean
}

export function SimulationResult({ original, originalRequest, request, simulation, updating }: SimulationResultProps) {
  const sinceLatest = simulation.predicted_score - original.predicted_score
  const changes = describeChanges(originalRequest, request)

  return (
    <div
      aria-busy={updating}
      className={cn(
        'rounded-card border border-dashed border-lower/60 bg-lower-soft/40 p-5 transition-opacity sm:p-6',
        updating && 'opacity-60',
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <Badge tone="hypothetical">
          <FlaskConical aria-hidden className="size-3" />
          Hypothetical
        </Badge>
        <span className="text-xs text-ink-soft">Not saved</span>
      </div>

      <p className="mt-4 text-sm font-medium text-ink-soft">Estimated score if these answers were true</p>
      <p aria-live="polite" className="text-display tabular-nums text-ink">
        {formatScore(simulation.predicted_score)}
      </p>

      <dl className="mt-4 space-y-3 text-sm">
        <div>
          <dt className="text-ink-faint">Compared with your latest assessment</dt>
          <dd className="text-ink">
            {describeGap(sinceLatest, `your ${formatScore(original.predicted_score)} on ${formatDate(original.created_at)}`)}
            <span className="block text-xs text-ink-faint">Worked out here from your saved score.</span>
          </dd>
        </div>
        <div>
          <dt className="text-ink-faint">Compared with the model baseline</dt>
          <dd className="text-ink">
            {describeGap(simulation.score_difference, `the baseline of ${formatScore(simulation.baseline_score)}`)}
            <span className="block text-xs text-ink-faint">As calculated by the model.</span>
          </dd>
        </div>
      </dl>

      <ComparisonRail baseline={simulation.baseline_score} current={original.predicted_score} hypothetical={simulation.predicted_score} />

      <section className="mt-5 border-t border-line pt-4" aria-labelledby="changes-heading">
        <h3 id="changes-heading" className="text-sm font-medium text-ink">What you changed</h3>
        <ul className="mt-2 space-y-1 text-sm text-ink-soft">
          {changes.map(({ field, from, to }) => (
            <li key={field}>
              <span className="text-ink">{featureLabel(field)}:</span> {formatFeatureValue(field, from)} → {formatFeatureValue(field, to)}
            </li>
          ))}
        </ul>
      </section>

      <p className="mt-5 text-sm text-ink-soft">{simulation.interpretation}</p>

      <Callout className="mt-5">
        A simulation shows what the model would estimate for different answers. It isn't a forecast, and changing one
        habit doesn't guarantee any result.
      </Callout>
    </div>
  )
}
