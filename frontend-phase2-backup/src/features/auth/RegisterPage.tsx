import { PagePlaceholder } from '@/components/feedback/PagePlaceholder'
import { PageHeader } from '@/components/layout/PageHeader'

export default function RegisterPage() {
  return (
    <>
      <PageHeader title="Create your account" description="Set up your account to start tracking your estimates." />
      <PagePlaceholder phase="Phase 3" />
    </>
  )
}
