import { PagePlaceholder } from '@/components/feedback/PagePlaceholder'
import { PageHeader } from '@/components/layout/PageHeader'

export default function HistoryPage() {
  return (
    <>
      <PageHeader title="History" description="Every assessment you've completed." />
      <PagePlaceholder phase="Phase 4" />
    </>
  )
}
