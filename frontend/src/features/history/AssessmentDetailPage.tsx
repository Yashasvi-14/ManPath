import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, FileQuestion } from 'lucide-react'
import { ApiError, toErrorMessage } from '@/api/errors'
import { queryKeys } from '@/api/queryKeys'
import { assessmentService } from '@/api/services/assessments'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { PageSkeleton } from '@/components/feedback/PageSkeleton'
import { PageHeader } from '@/components/layout/PageHeader'
import { buttonStyles } from '@/components/ui/buttonStyles'
import { ResultView } from '@/features/results/ResultView'
import { fromAssessment } from '@/features/results/viewModel'
import { formatDateTime } from '@/lib/format'

const backToHistory = (
  <Link to="/history" className={buttonStyles({ variant: 'secondary' })}>
    <ArrowLeft aria-hidden className="size-4" />
    Back to history
  </Link>
)

export default function AssessmentDetailPage() {
  const { assessmentId = '' } = useParams()

  const query = useQuery({
    queryKey: queryKeys.assessments.detail(assessmentId),
    queryFn: ({ signal }) => assessmentService.get(assessmentId, signal),
  })

  if (query.isPending) return <PageSkeleton />

  if (query.isError) {
    // The backend answers 404 for a missing or someone else's assessment, and 422 for a malformed id.
    const missing = query.error instanceof ApiError && (query.error.status === 404 || query.error.status === 422)
    return (
      <>
        <PageHeader title="Assessment" actions={backToHistory} />
        {missing ? (
          <EmptyState
            icon={FileQuestion}
            title="We can't find that assessment"
            description="It may not exist, or the link may be out of date."
            action={backToHistory}
          />
        ) : (
          <ErrorState
            title="We couldn't load this assessment"
            message={toErrorMessage(query.error)}
            onRetry={() => void query.refetch()}
          />
        )}
      </>
    )
  }

  const assessment = query.data
  return (
    <>
      <PageHeader title="Assessment" description={formatDateTime(assessment.created_at)} actions={backToHistory} />
      <ResultView
        result={fromAssessment(assessment)}
        caption={`Model version ${assessment.model_version}`}
        actions={
          <>
            {backToHistory}
            <Link to="/assessment" className={buttonStyles({ variant: 'primary' })}>
              Start a new assessment
            </Link>
          </>
        }
      />
    </>
  )
}
