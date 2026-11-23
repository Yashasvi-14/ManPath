import { PagePlaceholder } from '@/components/feedback/PagePlaceholder'
import { PageHeader } from '@/components/layout/PageHeader'

export default function LoginPage() {
  return (
    <>
      <PageHeader title="Sign in" description="Welcome back. Pick up where you left off." />
      <PagePlaceholder phase="Phase 3" />
    </>
  )
}
