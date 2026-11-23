import { PagePlaceholder } from '@/components/feedback/PagePlaceholder'
import { PageHeader } from '@/components/layout/PageHeader'

export default function AssessmentResultPage() {
  return (
    <>
      <PageHeader title="Your result" description="Your estimate and the factors that shaped it." />
      <PagePlaceholder phase="Phase 3" />
    </>
  )
}
