import { Link } from 'react-router-dom'
import { ChartLine } from 'lucide-react'
import { toErrorMessage } from '@/api/errors'
import { CATEGORICAL_FEATURES, HABIT_FEATURES, type AnalyticsOverviewResponse } from '@/api/types'
import { Disclaimer } from '@/components/feedback/Disclaimer'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { PageHeader } from '@/components/layout/PageHeader'
import { buttonStyles } from '@/components/ui/buttonStyles'
import { Card } from '@/components/ui/Card'
import { Skeleton } from '@/components/ui/Skeleton'
import { CategoryCard } from '@/features/analytics/CategoryCard'
import { HabitTrendCard } from '@/features/analytics/HabitTrendCard'
import { InsightsList } from '@/features/analytics/InsightsList'
import { emptyInsightsMessage } from '@/features/analytics/insights'
import { ScoreTrendChart } from '@/features/analytics/ScoreTrendChart'
import { useAnalyticsOverview } from '@/features/analytics/useAnalyticsOverview'
import { formatScore, formatScoreDelta } from '@/config/score'
import { countryLabel } from '@/lib/options'
import { formatDate } from '@/lib/format'

export default function AnalyticsPage() {
  const overview = useAnalyticsOverview()

  return (
    <>
      <PageHeader title="Analytics" description="How your estimates and habits change across your assessments." />

      {overview.isPending ? <AnalyticsSkeleton /> : null}

      {overview.isError ? (
        <ErrorState
          title="We couldn't load your analytics"
          message={toErrorMessage(overview.error)}
          onRetry={() => void overview.refetch()}
        />
      ) : null}

      {overview.data ? <AnalyticsContent data={overview.data} /> : null}
    </>
  )
}

function AnalyticsContent({ data }: { data: AnalyticsOverviewResponse }) {
  const { summary, profile, score_history, habit_trends, categorical_trends, latest_explanation, insights } = data

  if (summary.total_assessments === 0 || score_history.length === 0) {
    return (
      <EmptyState
        icon={ChartLine}
        title="No analytics yet"
        description="Charts and trends are built from your assessments. Complete one to get started."
        action={
          <Link to="/assessment" className={buttonStyles({ size: 'lg' })}>
            Start your first assessment
          </Link>
        }
      />
    )
  }

  const habits = HABIT_FEATURES.flatMap((feature) => {
    const trend = habit_trends.find((candidate) => candidate.feature === feature)
    return trend && trend.history.length > 0 ? [trend] : []
  })
  const categories = CATEGORICAL_FEATURES.flatMap((feature) => {
    const trend = categorical_trends.find((candidate) => candidate.feature === feature)
    return trend && trend.distribution.length > 0 ? [trend] : []
  })

  const profileRows: [string, string | null][] = [
    ['Age', profile.age === null ? null : String(profile.age)],
    ['Gender', profile.gender],
    ['Academic level', profile.academic_level],
    ['Country', profile.country === null ? null : countryLabel(profile.country)],
  ]

  return (
    <div className="space-y-10">
      <Card>
        <dl className="grid grid-cols-2 gap-6 sm:grid-cols-4">
          <Stat label="Assessments" value={String(summary.total_assessments)} />
          <Stat label="Latest score" value={summary.latest_score === null ? '—' : formatScore(summary.latest_score)} />
          <Stat label="Change since previous" value={summary.score_difference === null ? '—' : formatScoreDelta(summary.score_difference)} />
          <Stat label="Tracking since" value={score_history[0] ? formatDate(score_history[0].date) : '—'} />
        </dl>
      </Card>

      <section aria-labelledby="score-heading">
        <h2 id="score-heading" className="text-heading mb-1 text-ink">Score over time</h2>
        <p className="mb-4 text-ink-soft">One point per assessment, evenly spaced, oldest on the left.</p>
        <Card>
          <ScoreTrendChart history={score_history} height={280} baseline={latest_explanation?.baseline_score ?? null} />
          {score_history.length < 2 ? (
            <p className="mt-3 text-sm text-ink-soft">Complete another assessment to start seeing a trend.</p>
          ) : null}
          <p className="mt-3 text-sm text-ink-faint">
            The dashed line is the model's baseline. <Link to="/assessment/result" className="font-medium text-accent-ink hover:underline">See what shaped your latest score</Link>
          </p>
        </Card>
      </section>

      {habits.length > 0 ? (
        <section aria-labelledby="habits-heading">
          <h2 id="habits-heading" className="text-heading mb-1 text-ink">Habits</h2>
          <p className="mb-4 text-ink-soft">Each chart has its own scale, so compare the shape, not the height.</p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {habits.map((trend) => (
              <HabitTrendCard key={trend.feature} trend={trend} />
            ))}
          </div>
        </section>
      ) : null}

      {categories.length > 0 ? (
        <section aria-labelledby="categories-heading">
          <h2 id="categories-heading" className="text-heading mb-1 text-ink">Patterns in your answers</h2>
          <p className="mb-4 text-ink-soft">How often each answer appears across all of your assessments.</p>
          <div className="grid gap-4 lg:grid-cols-3">
            {categories.map((trend) => (
              <CategoryCard key={trend.feature} trend={trend} />
            ))}
          </div>
        </section>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-5">
        <section aria-labelledby="insights-heading" className="lg:col-span-3">
          <h2 id="insights-heading" className="text-heading mb-3 text-ink">What changed</h2>
          <Card>
            {insights.length > 0 ? <InsightsList insights={insights} /> : <p className="text-ink-soft">{emptyInsightsMessage(summary.total_assessments)}</p>}
          </Card>
        </section>

        <section aria-labelledby="profile-heading" className="lg:col-span-2">
          <h2 id="profile-heading" className="text-heading mb-3 text-ink">Your latest profile</h2>
          <Card>
            <dl className="divide-y divide-line">
              {profileRows.map(([label, value]) => (
                <div key={label} className="flex items-baseline justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
                  <dt className="text-ink-soft">{label}</dt>
                  <dd className="font-medium text-ink">{value ?? '—'}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-sm text-ink-faint">Taken from your most recent assessment.</p>
          </Card>
        </section>
      </div>

      <Disclaimer />
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-ink-faint">{label}</dt>
      <dd className="text-heading tabular-nums text-ink">{value}</dd>
    </div>
  )
}

function AnalyticsSkeleton() {
  return (
    <div role="status" aria-label="Loading your analytics" className="space-y-6">
      <Skeleton className="h-24 w-full rounded-card" />
      <Skeleton className="h-80 w-full rounded-card" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-40 rounded-card" />)}
      </div>
    </div>
  )
}
