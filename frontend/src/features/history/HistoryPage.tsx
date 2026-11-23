import { useEffect } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { History } from 'lucide-react'
import { toErrorMessage } from '@/api/errors'
import { queryKeys } from '@/api/queryKeys'
import { assessmentService } from '@/api/services/assessments'
import type { AssessmentListResponse } from '@/api/types'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { PageHeader } from '@/components/layout/PageHeader'
import { buttonStyles } from '@/components/ui/buttonStyles'
import { Pagination } from '@/components/ui/Pagination'
import { Skeleton } from '@/components/ui/Skeleton'
import { AssessmentRow } from '@/features/history/AssessmentRow'

export const HISTORY_PAGE_SIZE = 10

function parsePage(raw: string | null): number {
  const page = Number(raw)
  return Number.isInteger(page) && page >= 1 ? page : 1
}

export default function HistoryPage() {
  const [params, setParams] = useSearchParams()
  const page = parsePage(params.get('page'))
  const skip = (page - 1) * HISTORY_PAGE_SIZE

  // One extra row is requested so the last row on a page can show its change since the
  // next-older assessment. The extra row is never displayed.
  const query = useQuery({
    queryKey: queryKeys.assessments.list(skip, HISTORY_PAGE_SIZE + 1),
    queryFn: ({ signal }) => assessmentService.list({ skip, limit: HISTORY_PAGE_SIZE + 1, signal }),
    placeholderData: keepPreviousData,
  })

  // Pagination changes the query string only, so move the reader back to the top themselves.
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [page])

  const goToPage = (next: number) => setParams(next <= 1 ? {} : { page: String(next) })

  return (
    <>
      <PageHeader title="History" description="Every assessment you've completed, newest first." />

      {query.isPending ? <HistorySkeleton /> : null}

      {query.isError ? (
        <ErrorState
          title="We couldn't load your history"
          message={toErrorMessage(query.error)}
          onRetry={() => void query.refetch()}
        />
      ) : null}

      {query.data ? <HistoryList data={query.data} page={page} skip={skip} onPageChange={goToPage} /> : null}
    </>
  )
}

function HistoryList({
  data,
  page,
  skip,
  onPageChange,
}: {
  data: AssessmentListResponse
  page: number
  skip: number
  onPageChange: (page: number) => void
}) {
  const { assessments, total } = data

  if (total === 0) {
    return (
      <EmptyState
        icon={History}
        title="No assessments yet"
        description="When you complete an assessment it is saved here, so you can look back at your estimates and what shaped them."
        action={
          <Link to="/assessment" className={buttonStyles({ size: 'lg' })}>
            Start your first assessment
          </Link>
        }
      />
    )
  }

  const pageCount = Math.max(1, Math.ceil(total / HISTORY_PAGE_SIZE))

  if (assessments.length === 0) {
    return (
      <EmptyState
        title="That page doesn't exist"
        description={`You have ${total} ${total === 1 ? 'assessment' : 'assessments'} across ${pageCount} ${pageCount === 1 ? 'page' : 'pages'}.`}
        action={
          <button type="button" onClick={() => onPageChange(1)} className={buttonStyles({ variant: 'secondary' })}>
            Back to the first page
          </button>
        }
      />
    )
  }

  const shown = assessments.slice(0, HISTORY_PAGE_SIZE)
  const first = skip + 1
  const last = skip + shown.length

  return (
    <>
      <ol aria-label="Assessments" className="space-y-3">
        {shown.map((assessment, index) => (
          <AssessmentRow key={assessment.id} assessment={assessment} previous={assessments[index + 1] ?? null} />
        ))}
      </ol>
      {pageCount > 1 ? (
        <Pagination page={page} pageCount={pageCount} onPageChange={onPageChange} summary={`Showing ${first}–${last} of ${total}`} />
      ) : (
        <p className="mt-6 text-sm text-ink-soft">
          {total} {total === 1 ? 'assessment' : 'assessments'}
        </p>
      )}
    </>
  )
}

function HistorySkeleton() {
  return (
    <div role="status" aria-label="Loading your history" className="space-y-3">
      {Array.from({ length: 4 }, (_, index) => (
        <Skeleton key={index} className="h-[5.5rem] w-full rounded-card" />
      ))}
    </div>
  )
}
