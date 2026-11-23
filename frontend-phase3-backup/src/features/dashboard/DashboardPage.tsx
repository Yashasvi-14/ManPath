import { Link } from 'react-router-dom'
import { ClipboardList } from 'lucide-react'
import { toErrorMessage } from '@/api/errors'
import type { AnalyticsOverviewResponse } from '@/api/types'
import { Disclaimer } from '@/components/feedback/Disclaimer'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { PageHeader } from '@/components/layout/PageHeader'
import { buttonStyles } from '@/components/ui/buttonStyles'
import { Card } from '@/components/ui/Card'
import { Skeleton } from '@/components/ui/Skeleton'
import { InsightsList } from '@/features/analytics/InsightsList'
import { ScoreTrendChart } from '@/features/analytics/ScoreTrendChart'
import { useAnalyticsOverview } from '@/features/analytics/useAnalyticsOverview'
import { HabitSnapshot } from '@/features/dashboard/HabitSnapshot'
import { describeBaselineGap } from '@/features/results/baseline'
import { ScoreSummary } from '@/features/results/ScoreSummary'
import { formatDate, formatNumber } from '@/lib/format'

const RECENT_POINTS = 12

export default function DashboardPage() {
  const overview = useAnalyticsOverview()

  return (
    <>
      <PageHeader title="Dashboard" description="Your latest estimate, recent changes and a next step." />

      {overview.isPending ? <DashboardSkeleton /> : null}

      {overview.isError ? (
        <ErrorState
          title="We couldn't load your dashboard"
          message={toErrorMessage(overview.error)}
          onRetry={() => void overview.refetch()}
        />
      ) : null}

      {overview.data ? <DashboardContent data={overview.data} /> : null}
    </>
  )
}

function DashboardContent({ data }: { data: AnalyticsOverviewResponse }) {
  const { summary, score_history, habit_trends, insights, latest_explanation } = data

  if (summary.latest_score === null || summary.total_assessments === 0) {
    return (
      <div className="space-y-6">
        <EmptyState
          icon={ClipboardList}
          title="Take your first assessment"
          description="Answer a few questions about your study, phone use, sleep, activity and stress. You'll get an estimated well-being score and see which of your answers shaped it."
          action={
            <Link to="/assessment" className={buttonStyles({ size: 'lg' })}>
              Start your first assessment
            </Link>
          }
        />
        <Disclaimer />
      </div>
    )
  }

  const baseline = latest_explanation?.baseline_score ?? null
  const lastCompleted = score_history.at(-1)?.date
  const recent = score_history.slice(-RECENT_POINTS)

  return (
    <div className="space-y-6">
      <Card className="sm:p-8">
        <div className="grid gap-8 lg:grid-cols-[1fr_auto]">
          <ScoreSummary
            score={summary.latest_score}
            baseline={baseline}
            note={describeProgress(summary.latest_score, summary.score_difference, baseline)}
          />
          <dl className="flex gap-8 lg:flex-col lg:gap-5 lg:border-l lg:border-line lg:pl-8">
            <div>
              <dt className="text-sm text-ink-faint">Assessments</dt>
              <dd className="text-heading tabular-nums text-ink">{summary.total_assessments}</dd>
            </div>
            {lastCompleted ? (
              <div>
                <dt className="text-sm text-ink-faint">Last completed</dt>
                <dd className="text-heading text-ink">{formatDate(lastCompleted)}</dd>
              </div>
            ) : null}
          </dl>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-5">
          <p className="max-w-md text-ink-soft">Habits shift, and so can your estimate. A new assessment shows how.</p>
          <div className="flex flex-wrap gap-3">
            <Link to="/assessment/result" className={buttonStyles({ variant: 'ghost' })}>
              See what shaped it
            </Link>
            <Link to="/assessment" className={buttonStyles({ variant: 'primary' })}>
              New assessment
            </Link>
          </div>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <h2 className="text-heading mb-4 text-ink">Recent scores</h2>
          <ScoreTrendChart history={recent} />
          {recent.length < 2 ? (
            <p className="mt-3 text-sm text-ink-soft">Complete another assessment to start seeing a trend.</p>
          ) : null}
        </Card>

        <Card className="lg:col-span-2">
          <h2 className="text-heading mb-4 text-ink">Your habits</h2>
          <HabitSnapshot trends={habit_trends} />
        </Card>
      </div>

      <Card>
        <h2 className="text-heading mb-3 text-ink">What changed</h2>
        {insights.length > 0 ? (
          <InsightsList insights={insights} />
        ) : (
          <p className="text-ink-soft">
            {summary.total_assessments < 2
              ? "Observations about what changed between assessments appear here once you've completed two."
              : 'Nothing changed between your last two assessments.'}
          </p>
        )}
      </Card>

      <Disclaimer />
    </div>
  )
}

/** "Up 0.12 from your previous assessment. That's 0.30 points above the baseline." */
function describeProgress(score: number, difference: number | null, baseline: number | null): string {
  const parts: string[] = []
  if (difference !== null) {
    parts.push(
      Math.abs(difference) < 0.005
        ? 'Unchanged from your previous assessment'
        : `${difference > 0 ? 'Up' : 'Down'} ${formatNumber(Math.abs(difference), 2)} from your previous assessment`,
    )
  }
  if (baseline !== null) {
    const gap = describeBaselineGap(score, baseline)
    parts.push(parts.length > 0 ? `that's ${gap}` : `That's ${gap}`)
  }
  return parts.length === 0 ? 'This is your first assessment.' : `${parts.join(', and ')}.`
}

function DashboardSkeleton() {
  return (
    <div role="status" aria-label="Loading your dashboard" className="space-y-6">
      <Skeleton className="h-64 w-full rounded-card" />
      <div className="grid gap-6 lg:grid-cols-5">
        <Skeleton className="h-72 rounded-card lg:col-span-3" />
        <Skeleton className="h-72 rounded-card lg:col-span-2" />
      </div>
    </div>
  )
}

