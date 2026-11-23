import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { Plus, Trash2 } from 'lucide-react'
import { toErrorMessage } from '@/api/errors'
import type { Conversation } from '@/api/types'
import { ErrorState } from '@/components/feedback/ErrorState'
import { Button } from '@/components/ui/Button'
import { buttonStyles } from '@/components/ui/buttonStyles'
import { Skeleton } from '@/components/ui/Skeleton'
import { useConversations, useDeleteConversation } from '@/features/assistant/useChat'
import { formatDateTime } from '@/lib/format'
import { cn } from '@/lib/cn'

interface ConversationListProps {
  activeId: string | undefined
  /** The open conversation's first question: the backend never titles conversations, so this is the best label we have. */
  activeTitle?: string
  onSelect?: () => void
  /** Called after the open conversation is deleted. */
  onDeletedActive: () => void
}

export function ConversationList({ activeId, activeTitle, onSelect, onDeletedActive }: ConversationListProps) {
  const conversations = useConversations()
  const remove = useDeleteConversation()
  const [confirming, setConfirming] = useState<string | null>(null)

  function confirmDelete(conversation: Conversation) {
    remove.mutate(conversation.id, {
      onSuccess: () => {
        setConfirming(null)
        if (conversation.id === activeId) onDeletedActive()
      },
    })
  }

  return (
    <div className="flex h-full flex-col gap-3">
      <Link to="/assistant" onClick={onSelect} className={buttonStyles({ variant: 'secondary', className: 'w-full' })}>
        <Plus aria-hidden className="size-4" />
        New conversation
      </Link>

      {conversations.isPending ? (
        <div role="status" aria-label="Loading conversations" className="space-y-2">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-12 w-full" />)}
        </div>
      ) : null}

      {conversations.isError ? (
        <ErrorState title="Conversations didn't load" message={toErrorMessage(conversations.error)} onRetry={() => void conversations.refetch()} className="p-4" />
      ) : null}

      {conversations.data && conversations.data.length === 0 ? (
        <p className="px-1 text-sm text-ink-soft">Your conversations will be saved here.</p>
      ) : null}

      {conversations.data && conversations.data.length > 0 ? (
        <nav aria-label="Conversations" className="min-h-0 flex-1 overflow-y-auto">
          <ul className="space-y-1">
            {conversations.data.map((conversation) => (
              <li key={conversation.id}>
                {confirming === conversation.id ? (
                  <div role="group" aria-label="Confirm delete" className="rounded-control border border-danger/40 bg-danger-soft p-3 text-sm">
                    <p className="text-ink">Delete this conversation and its messages?</p>
                    {remove.isError ? <p role="alert" className="mt-1 text-danger">{toErrorMessage(remove.error)}</p> : null}
                    <div className="mt-2 flex gap-2">
                      <Button variant="danger" size="sm" loading={remove.isPending} onClick={() => confirmDelete(conversation)}>
                        Delete
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => { setConfirming(null); remove.reset() }}>
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="group relative">
                    <NavLink
                      to={`/assistant/${conversation.id}`}
                      onClick={onSelect}
                      className={({ isActive }) =>
                        cn(
                          'block rounded-control px-3 py-2.5 pr-10 text-sm transition-colors',
                          isActive ? 'bg-accent-soft text-accent-ink' : 'text-ink-soft hover:bg-sunken hover:text-ink',
                        )
                      }
                    >
                      <span className="block font-medium">{formatDateTime(conversation.updated_at)}</span>
                      <span className="block truncate text-xs opacity-80">{conversation.id === activeId && activeTitle ? activeTitle : 'Conversation'}</span>
                    </NavLink>
                    <button
                      type="button"
                      onClick={() => { remove.reset(); setConfirming(conversation.id) }}
                      aria-label={`Delete conversation from ${formatDateTime(conversation.updated_at)}`}
                      className="absolute right-1.5 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-control text-ink-faint hover:bg-sunken hover:text-danger focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                    >
                      <Trash2 aria-hidden className="size-4" />
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </div>
  )
}
