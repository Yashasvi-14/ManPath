import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import type { AssessmentResponse } from '@/api/types'
import { formatScore } from '@/config/score'
import { featureLabel } from '@/lib/features'
import { formatDateTime, formatNumber, formatSigned } from '@/lib/format'

interface AssessmentRowProps {
  assessment: AssessmentResponse
  /** The next-older assessment, for the change since then. Null for the very first one. */
  previous: AssessmentResponse | null
}

function topFactor(assessment: AssessmentResponse): { label: string; value: number } | null {
  const contributions = assessment.explanation?.feature_contributions ?? []
  const top = [...contributions].sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution))[0]
  return top ? { label: featureLabel(top.feature), value: top.contribution } : null
}

function describeChange(current: number, previous: number): string {
  const change = current - previous
  return Math.abs(change) < 0.005 ? 'No change since the one before' : `${change > 0 ? 'Up' : 'Down'} ${formatNumber(Math.abs(change), 2)} since the one before`
}

export function AssessmentRow({ assessment, previous }: AssessmentRowProps) {
  const factor = topFactor(assessment)

  return (
    <li>
      <Link
        to={`/history/${assessment.id}`}
        className="group flex items-center gap-4 rounded-card border border-line bg-surface p-4 transition-colors hover:border-line-strong hover:bg-sunken sm:p-5"
      >
        <div className="min-w-0 flex-1">
          <p className="font-medium text-ink">{formatDateTime(assessment.created_at)}</p>
          <p className="mt-0.5 text-sm text-ink-soft">
            {previous ? describeChange(assessment.predicted_score, previous.predicted_score) : 'First assessment'}
          </p>
          {factor ? (
            <p className="mt-0.5 truncate text-sm text-ink-faint">
              Biggest factor: {factor.label} ({formatSigned(factor.value, 2)})
            </p>
          ) : null}
        </div>

        <div className="text-right">
          <p className="text-xs text-ink-faint">Score</p>
          <p className="text-heading tabular-nums text-ink">{formatScore(assessment.predicted_score)}</p>
        </div>
        <ChevronRight aria-hidden className="size-4 shrink-0 text-ink-faint transition-transform group-hover:translate-x-0.5" />
      </Link>
    </li>
  )
}
