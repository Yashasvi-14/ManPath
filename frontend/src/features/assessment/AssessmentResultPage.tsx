import { useLocation, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ClipboardList } from 'lucide-react'
import { toErrorMessage } from '@/api/errors'
import { queryKeys } from '@/api/queryKeys'
import { assessmentService } from '@/api/services/assessments'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { PageSkeleton } from '@/components/feedback/PageSkeleton'
import { PageHeader } from '@/components/layout/PageHeader'
import { buttonStyles } from '@/components/ui/buttonStyles'
import { isAssessmentResultState } from '@/features/assessment/resultState'
import { ResultView } from '@/features/results/ResultView'
import { fromAssessment, fromPrediction } from '@/features/results/viewModel'

/**
 * Shows the result just returned by the backend (handed over in router state) or,
 * when opened directly, the most recent saved assessment.
 */
export default function AssessmentResultPage() {
  const { state } = useLocation()
  const fresh = isAssessmentResultState(state) ? state : null

  const latest = useQuery({
    queryKey: queryKeys.assessments.list(0, 1),
    queryFn: ({ signal }) => assessmentService.list({ limit: 1, signal }),
    enabled: fresh === null,
  })

  const header = <PageHeader title="Your result" description="Your estimate and the factors that shaped it." />

  if (fresh) {
    return (
      <>
        {header}
        <ResultView result={fromPrediction(fresh.result, fresh.input)} caption="Just completed" />
      </>
    )
  }

  if (latest.isPending) return <PageSkeleton />

  if (latest.isError) {
    return (
      <>
        {header}
        <ErrorState
          title="We couldn't load your latest result"
          message={toErrorMessage(latest.error)}
          onRetry={() => void latest.refetch()}
        />
      </>
    )
  }

  const newest = latest.data.assessments[0]
  if (!newest) {
    return (
      <>
        {header}
        <EmptyState
          icon={ClipboardList}
          title="No results yet"
          description="Complete an assessment and your estimate will appear here."
          action={
            <Link to="/assessment" className={buttonStyles({ variant: 'primary' })}>
              Start an assessment
            </Link>
          }
        />
      </>
    )
  }

  return (
    <>
      {header}
      <ResultView result={fromAssessment(newest)} />
    </>
  )
}
