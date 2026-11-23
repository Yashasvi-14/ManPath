import { useEffect, useState } from 'react'

const SLOW_AFTER_MS = 10_000

/** Shown while the backend waits on the model (which can take a while; the backend gives up after 30s). */
export function TypingIndicator() {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER_MS)
    return () => clearTimeout(timer)
  }, [])

  return (
    <div role="status" className="flex items-center gap-3 text-sm text-ink-soft">
      <span aria-hidden className="flex gap-1 rounded-card bg-sunken px-3.5 py-3">
        {[0, 150, 300].map((delay) => (
          <span key={delay} className="size-1.5 animate-pulse rounded-full bg-ink-faint" style={{ animationDelay: `${delay}ms` }} />
        ))}
      </span>
      <span>{slow ? 'This is taking longer than usual…' : 'ManPath AI is replying…'}</span>
    </div>
  )
}
