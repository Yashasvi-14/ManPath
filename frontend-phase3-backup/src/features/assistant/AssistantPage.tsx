import { PagePlaceholder } from '@/components/feedback/PagePlaceholder'
import { PageHeader } from '@/components/layout/PageHeader'

export default function AssistantPage() {
  return (
    <>
      <PageHeader title="Assistant" description="Ask questions about your results and habits." />
      <PagePlaceholder phase="Phase 4" />
    </>
  )
}
