import { useRef, useState, type KeyboardEvent } from 'react'
import { SendHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { formatNumber } from '@/lib/format'

/** Backend limit for one message (ChatMessageRequest.content). */
export const MAX_MESSAGE_LENGTH = 10_000
const COUNTER_FROM = 9_000

interface ComposerProps {
  disabled: boolean
  /** Resolve true once the message is on its way; the text is cleared then. */
  onSend: (text: string) => Promise<boolean>
}

export function Composer({ disabled, onSend }: ComposerProps) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const areaRef = useRef<HTMLTextAreaElement>(null)

  const trimmed = text.trim()
  const canSend = trimmed.length > 0 && text.length <= MAX_MESSAGE_LENGTH && !disabled && !busy

  function resize() {
    const area = areaRef.current
    if (!area) return
    area.style.height = 'auto'
    area.style.height = `${Math.min(area.scrollHeight, 192)}px`
  }

  async function submit() {
    if (!canSend) return
    setBusy(true)
    const sent = await onSend(trimmed)
    setBusy(false)
    if (sent) {
      setText('')
      requestAnimationFrame(() => {
        resize()
        areaRef.current?.focus()
      })
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Enter sends; Shift+Enter adds a line. Never interrupt an IME composition.
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      void submit()
    }
  }

  return (
    <div className="border-t border-line p-3 sm:p-4">
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <label htmlFor="chat-message" className="sr-only">
            Message to ManPath AI
          </label>
          <textarea
            id="chat-message"
            ref={areaRef}
            rows={1}
            value={text}
            disabled={disabled}
            onChange={(event) => {
              setText(event.target.value)
              resize()
            }}
            onKeyDown={handleKeyDown}
            placeholder="Ask about your results or habits"
            aria-describedby="chat-hint"
            className="block max-h-48 w-full resize-none rounded-control border border-line-strong bg-surface px-3.5 py-2.5 text-[0.9375rem] text-ink placeholder:text-ink-faint hover:border-ink-faint focus-visible:border-accent disabled:cursor-not-allowed disabled:opacity-60"
          />
        </div>
        <Button onClick={() => void submit()} disabled={!canSend} loading={busy} aria-label="Send message" className="size-11 px-0 sm:size-10">
          {busy ? null : <SendHorizontal aria-hidden className="size-4" />}
        </Button>
      </div>
      <p id="chat-hint" className="mt-2 flex justify-between gap-3 text-xs text-ink-faint">
        <span>Enter to send, Shift+Enter for a new line. AI can make mistakes.</span>
        {text.length >= COUNTER_FROM ? (
          <span role="status" className={text.length > MAX_MESSAGE_LENGTH ? 'font-medium text-danger' : undefined}>
            {formatNumber(text.length, 0)} / {formatNumber(MAX_MESSAGE_LENGTH, 0)}
          </span>
        ) : null}
      </p>
    </div>
  )
}
