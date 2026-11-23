import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import * as Dialog from '@radix-ui/react-dialog'
import { useQueryClient } from '@tanstack/react-query'
import { Info, ListChecks, MessageSquareText, X } from 'lucide-react'
import { ApiError, toErrorMessage } from '@/api/errors'
import { queryKeys } from '@/api/queryKeys'
import type { ChatMessage } from '@/api/types'
import { ErrorState } from '@/components/feedback/ErrorState'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Callout } from '@/components/ui/Callout'
import { Skeleton } from '@/components/ui/Skeleton'
import { useAnalyticsOverview } from '@/features/analytics/useAnalyticsOverview'
import { Composer } from '@/features/assistant/Composer'
import { ConversationList } from '@/features/assistant/ConversationList'
import { MessageBubble } from '@/features/assistant/MessageBubble'
import { TypingIndicator } from '@/features/assistant/TypingIndicator'
import { useConversationMessages, useCreateConversation, useSendMessage } from '@/features/assistant/useChat'

/** Things the assistant can really answer: it is given the person's saved assessments and analytics. */
const SUGGESTIONS = [
  'Explain my latest result in plain language',
  'What changed since my previous assessment?',
  'Which of my answers affected my score the most?',
  'What patterns do you see in my history?',
]

const TITLE_LENGTH = 52

interface Failure {
  conversationId: string | undefined
  content: string
  message: string
}

function describeFailure(error: unknown): string {
  if (error instanceof ApiError && error.status === 0) return `${error.message} Your message may not have been sent.`
  // The backend's 503 sentence already says the message was saved.
  return toErrorMessage(error)
}

export default function AssistantPage() {
  const { conversationId } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const messages = useConversationMessages(conversationId)
  const create = useCreateConversation()
  const send = useSendMessage()
  const analytics = useAnalyticsOverview()
  const [failure, setFailure] = useState<Failure | null>(null)
  const [listOpen, setListOpen] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)

  const replying = send.isPending && send.variables?.conversationId === conversationId

  // The message being sent is shown from the in-flight request, not written into the cache, so a
  // background refetch can never make it vanish. It is hidden only once the thread contains a saved
  // user message with the same text that was not there when sending began.
  const savedThread = messages.data ?? []
  const [idsAtSend, setIdsAtSend] = useState<readonly string[]>([])
  const sent = send.variables
  const alreadySaved =
    sent !== undefined &&
    savedThread.some((message) => message.role === 'user' && message.content === sent.content && !idsAtSend.includes(message.id))
  const pendingMessage: ChatMessage | null =
    replying && sent && !alreadySaved
      ? {
          id: 'pending',
          conversation_id: sent.conversationId,
          role: 'user',
          content: sent.content,
          created_at: new Date(send.submittedAt).toISOString(),
        }
      : null
  const thread = pendingMessage ? [...savedThread, pendingMessage] : savedThread
  const noAssessments = analytics.data?.summary.total_assessments === 0
  const visibleFailure = failure && failure.conversationId === conversationId ? failure : null

  // Keep the newest message in view.
  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    endRef.current?.scrollIntoView?.({ block: 'end', behavior: reduce ? 'auto' : 'smooth' })
  }, [thread.length, replying, visibleFailure])

  /** The person's own words are only cleared once the message is genuinely on its way. */
  async function handleSend(content: string): Promise<boolean> {
    setFailure(null)
    let id = conversationId

    // A conversation is created with its first message, so nobody is left with empty, untitled ones.
    if (!id) {
      try {
        const conversation = await create.mutateAsync()
        id = conversation.id
        // A brand-new conversation has no messages; seed that so the thread doesn't flash a loading state.
        queryClient.setQueryData<ChatMessage[]>(queryKeys.chat.messages(id), [])
        void queryClient.invalidateQueries({ queryKey: queryKeys.chat.conversations })
        navigate(`/assistant/${id}`)
      } catch (error) {
        setFailure({ conversationId: undefined, content, message: describeFailure(error) })
        return false
      }
    }

    const target = id
    setIdsAtSend(target === conversationId ? savedThread.map((message) => message.id) : [])
    send.mutate(
      { conversationId: target, content },
      { onError: (error) => setFailure({ conversationId: target, content, message: describeFailure(error) }) },
    )
    return true
  }

  const firstQuestion = thread.find((message) => message.role === 'user')?.content
  const title = firstQuestion
    ? firstQuestion.length > TITLE_LENGTH ? `${firstQuestion.slice(0, TITLE_LENGTH).trimEnd()}…` : firstQuestion
    : 'New conversation'

  const missing = messages.error instanceof ApiError && (messages.error.status === 404 || messages.error.status === 422)

  return (
    <>
      <PageHeader title="Assistant" description="Ask questions about your saved results and habits." />

      <div className="grid h-[calc(100dvh-14rem)] min-h-[34rem] gap-6 lg:h-[calc(100dvh-13rem)] lg:grid-cols-[17rem_minmax(0,1fr)]">
        <aside aria-label="Conversation history" className="hidden min-h-0 lg:block">
          <ConversationList activeId={conversationId} activeTitle={firstQuestion} onDeletedActive={() => navigate('/assistant')} />
        </aside>

        <section aria-label="Conversation" className="flex min-h-0 flex-col overflow-hidden rounded-card border border-line bg-surface">
          <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
            <h2 className="min-w-0 truncate font-medium text-ink">{title}</h2>
            <Dialog.Root open={listOpen} onOpenChange={setListOpen}>
              <Dialog.Trigger asChild>
                <Button variant="secondary" size="sm" className="lg:hidden">
                  <ListChecks aria-hidden className="size-4" />
                  Conversations
                </Button>
              </Dialog.Trigger>
              <Dialog.Portal>
                <Dialog.Overlay className="fixed inset-0 z-40 animate-fade-in bg-overlay" />
                <Dialog.Content aria-describedby={undefined} className="fixed inset-y-0 left-0 z-50 w-80 max-w-[88vw] animate-sheet-in border-r border-line bg-surface p-4 shadow-float outline-none">
                  <div className="mb-4 flex items-center justify-between">
                    <Dialog.Title className="text-heading text-ink">Conversations</Dialog.Title>
                    <Dialog.Close asChild>
                      <Button variant="ghost" size="sm" aria-label="Close conversations" className="size-9 px-0">
                        <X aria-hidden className="size-4" />
                      </Button>
                    </Dialog.Close>
                  </div>
                  <ConversationList
                    activeId={conversationId}
                    activeTitle={firstQuestion}
                    onSelect={() => setListOpen(false)}
                    onDeletedActive={() => { setListOpen(false); navigate('/assistant') }}
                  />
                </Dialog.Content>
              </Dialog.Portal>
            </Dialog.Root>
          </header>

          <p className="flex items-start gap-2 border-b border-line bg-sunken px-4 py-2.5 text-xs text-ink-soft">
            <Info aria-hidden className="mt-0.5 size-3.5 shrink-0" />
            <span>
              <span className="sm:hidden">
                Informational, not clinical advice. In distress or danger, contact local emergency services or someone you trust.
              </span>
              <span className="hidden sm:inline">
                ManPath AI explains your results in plain language. Its replies are informational, not clinical advice or a diagnosis.
                If you're in distress or in danger, contact local emergency services or someone you trust.
              </span>
            </span>
          </p>

          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
            {conversationId && messages.isPending ? <ThreadSkeleton /> : null}

            {conversationId && messages.isError ? (
              missing ? (
                <div className="mx-auto max-w-sm py-10 text-center">
                  <h3 className="text-heading text-ink">We can't find that conversation</h3>
                  <p className="mt-1.5 text-ink-soft">It may have been deleted.</p>
                  <Link to="/assistant" className="mt-4 inline-block font-medium text-accent-ink hover:underline">Start a new conversation</Link>
                </div>
              ) : (
                <ErrorState title="This conversation didn't load" message={toErrorMessage(messages.error)} onRetry={() => void messages.refetch()} />
              )
            ) : null}

            {thread.length === 0 && !messages.isError && !(conversationId && messages.isPending) && !replying ? (
              <EmptyChat noAssessments={noAssessments} disabled={replying} onPick={(text) => void handleSend(text)} />
            ) : null}

            {thread.length > 0 ? (
              <div role="log" aria-label="Messages" className="space-y-5">
                <ol className="space-y-5">
                  {thread.map((message) => <MessageBubble key={message.id} message={message} />)}
                </ol>
                {replying ? <TypingIndicator /> : null}
              </div>
            ) : null}

            {thread.length === 0 && replying ? <TypingIndicator /> : null}

            {visibleFailure ? (
              <div role="alert" className="mt-5 rounded-card border border-danger/30 bg-danger-soft p-4 text-sm">
                <p className="font-medium text-ink">The assistant couldn't reply.</p>
                <p className="mt-1 text-ink-soft">{visibleFailure.message}</p>
                <div className="mt-3 flex gap-2">
                  <Button size="sm" variant="secondary" onClick={() => void handleSend(visibleFailure.content)}>Try again</Button>
                  <Button size="sm" variant="ghost" onClick={() => setFailure(null)}>Dismiss</Button>
                </div>
              </div>
            ) : null}
            <div ref={endRef} />
          </div>

          <Composer disabled={replying || Boolean(conversationId && messages.isPending)} onSend={handleSend} />
        </section>
      </div>
    </>
  )
}

function EmptyChat({ noAssessments, disabled, onPick }: { noAssessments: boolean; disabled: boolean; onPick: (text: string) => void }) {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center py-6 text-center">
      <MessageSquareText aria-hidden className="mb-3 size-6 text-ink-faint" />
      <h3 className="text-heading text-ink">Ask about your results</h3>
      <p className="mt-1.5 text-ink-soft">
        I can explain your latest result, point out what changed, and describe patterns in the assessments you've saved.
      </p>

      {noAssessments ? (
        <Callout className="mt-5 text-left">
          You haven't completed an assessment yet, so there's nothing for the assistant to look at.{' '}
          <Link to="/assessment" className="font-medium text-accent-ink hover:underline">Start one</Link>
        </Callout>
      ) : (
        <ul aria-label="Suggested questions" className="mt-5 grid w-full gap-2 sm:grid-cols-2">
          {SUGGESTIONS.map((suggestion) => (
            <li key={suggestion}>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onPick(suggestion)}
                className="h-full w-full rounded-control border border-line-strong bg-surface px-3.5 py-3 text-left text-sm text-ink-soft transition-colors hover:border-accent hover:bg-accent-soft hover:text-accent-ink disabled:opacity-60"
              >
                {suggestion}
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-5 text-sm text-ink-faint">
        The assistant can't run simulations. To try different habits, use{' '}
        <Link to="/what-if" className="font-medium text-accent-ink hover:underline">What-if</Link>.
      </p>
    </div>
  )
}

function ThreadSkeleton() {
  return (
    <div role="status" aria-label="Loading messages" className="space-y-5">
      <Skeleton className="ml-auto h-12 w-2/3" />
      <Skeleton className="h-24 w-4/5" />
    </div>
  )
}
