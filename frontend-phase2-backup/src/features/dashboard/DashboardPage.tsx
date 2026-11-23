import { PagePlaceholder } from '@/components/feedback/PagePlaceholder'
import { PageHeader } from '@/components/layout/PageHeader'

export default function DashboardPage() {
  return (
    <>
      <PageHeader title="Dashboard" description="Your latest estimate, recent changes and next step." />
      <PagePlaceholder phase="Phase 3" />
    </>
  )
}
