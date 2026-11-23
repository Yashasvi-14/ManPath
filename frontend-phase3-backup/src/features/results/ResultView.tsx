import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Disclaimer } from '@/components/feedback/Disclaimer'
import { buttonStyles } from '@/components/ui/buttonStyles'
import { Callout } from '@/components/ui/Callout'
import { Card } from '@/components/ui/Card'
import { AnswersSummary } from '@/features/results/AnswersSummary'
import { ContributionChart } from '@/features/results/ContributionChart'
import { HowToRead } from '@/features/results/HowToRead'
import { ScoreSummary } from '@/features/results/ScoreSummary'
import type { ResultViewModel } from '@/features/results/viewModel'
import { formatDateTime } from '@/lib/format'

interface ResultViewProps {
  result: ResultViewModel
  /** Shown above the score, e.g. "Just completed" or the saved date. */
  caption?: string
  actions?: ReactNode
}

/** One result screen for a fresh prediction and (in Phase 4) a saved assessment. */
export function ResultView({ result, caption, actions }: ResultViewProps) {
  const { predictedScore, baselineScore, contributions, inputs, completedAt } = result
  const when = caption ?? (completedAt ? formatDateTime(completedAt) : undefined)

  return (
    <div className="space-y-8">
      <Card className="sm:p-8">
        {when ? <p className="mb-4 text-sm text-ink-faint">{when}</p> : null}
        <ScoreSummary score={predictedScore} baseline={baselineScore} />
      </Card>

      <section aria-labelledby="factors-heading">
        <h2 id="factors-heading" className="text-heading mb-1 text-ink">
          What shaped this estimate
        </h2>
        <p className="mb-4 text-ink-soft">How each of your answers moved the estimate away from the baseline.</p>
        <Card>
          {contributions.length > 0 ? (
            <ContributionChart contributions={contributions} inputs={inputs} />
          ) : (
            <Callout>A factor breakdown wasn't stored for this assessment, so only the score is available.</Callout>
          )}
        </Card>
      </section>

      <section aria-labelledby="read-heading">
        <h2 id="read-heading" className="text-heading mb-3 text-ink">
          How to read this
        </h2>
        <HowToRead predictedScore={predictedScore} baselineScore={baselineScore} />
      </section>

      {inputs ? (
        <details className="group rounded-card border border-line bg-surface">
          <summary className="cursor-pointer select-none rounded-card px-5 py-4 font-medium text-ink">Your answers</summary>
          <div className="border-t border-line p-5">
            <AnswersSummary inputs={inputs} />
          </div>
        </details>
      ) : null}

      <Disclaimer />

      <div className="flex flex-wrap gap-3">
        {actions ?? (
          <>
            <Link to="/assessment" className={buttonStyles({ variant: 'primary' })}>
              Start another assessment
            </Link>
            <Link to="/dashboard" className={buttonStyles({ variant: 'secondary' })}>
              Back to dashboard
            </Link>
          </>
        )}
      </div>
    </div>
  )
}
