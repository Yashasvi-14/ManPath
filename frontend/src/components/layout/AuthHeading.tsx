import type { ReactNode } from 'react'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

export function AuthHeading({ title, children }: { title: string; children?: ReactNode }) {
  useDocumentTitle(title)
  return (
    <div className="mb-6">
      <h1 className="text-title text-ink">{title}</h1>
      {children ? <p className="mt-1.5 text-ink-soft">{children}</p> : null}
    </div>
  )
}
