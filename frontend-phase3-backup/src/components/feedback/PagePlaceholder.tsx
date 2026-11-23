import { Construction } from 'lucide-react'
import { EmptyState } from '@/components/feedback/EmptyState'

/** Temporary body for screens that are built in a later phase. Shows no data. */
export function PagePlaceholder({ phase = 'Phase 3' }: { phase?: string }) {
  return (
    <EmptyState
      icon={Construction}
      title="This screen isn't built yet"
      description={`It is scheduled for ${phase} and will connect to the live backend.`}
    />
  )
}
