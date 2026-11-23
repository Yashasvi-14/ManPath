import { PagePlaceholder } from '@/components/feedback/PagePlaceholder'
import { PageHeader } from '@/components/layout/PageHeader'

export default function AssessmentDetailPage() {
  return (
    <>
      <PageHeader title="Assessment" description="A past assessment and its explanation." />
      <PagePlaceholder phase="Phase 4" />
    </>
  )
}
