import type { ChatMessage } from '@/api/types'
import { LogoMark } from '@/components/ui/Logo'
import { Markdown } from '@/components/ui/Markdown'
import { formatTime } from '@/lib/format'
import { cn } from '@/lib/cn'

export function MessageBubble({ message }: { message: ChatMessage }) {
  const fromPerson = message.role === 'user'
  const time = formatTime(message.created_at)

  return (
    <li className={cn('flex flex-col gap-1', fromPerson ? 'items-end' : 'items-start')}>
      <span className="sr-only">{fromPerson ? 'You said:' : 'ManPath AI said:'}</span>
      {!fromPerson ? (
        <span aria-hidden className="flex items-center gap-1.5 text-xs font-medium text-ink-faint">
          <LogoMark className="size-4" />
          ManPath AI
        </span>
      ) : null}
      <div
        className={cn(
          'max-w-[88%] rounded-card px-4 py-3 text-[0.9375rem] leading-relaxed sm:max-w-[80%]',
          fromPerson ? 'rounded-br-sm bg-accent-soft text-ink' : 'rounded-tl-sm border border-line bg-surface text-ink',
        )}
      >
        {fromPerson ? <p className="whitespace-pre-wrap break-words">{message.content}</p> : <Markdown>{message.content}</Markdown>}
      </div>
      {time ? <span className="px-1 text-xs text-ink-faint">{time}</span> : null}
    </li>
  )
}
