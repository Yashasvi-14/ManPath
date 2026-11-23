import { PagePlaceholder } from '@/components/feedback/PagePlaceholder'
import { PageHeader } from '@/components/layout/PageHeader'

export default function AssessmentPage() {
  return (
    <>
      <PageHeader title="New assessment" description="Answer a few questions about your routine to get an estimate." />
      <PagePlaceholder phase="Phase 3" />
    </>
  )
}
