import { api } from '@/api/client'
import type { ChatMessage, Conversation } from '@/api/types'

const conversation = (id: string) => `/chat/conversations/${encodeURIComponent(id)}`

export const chatService = {
  createConversation: () => api.post<Conversation>('/chat/conversations'),

  listConversations: (signal?: AbortSignal) =>
    api.get<Conversation[]>('/chat/conversations', { signal }),

  listMessages: (conversationId: string, signal?: AbortSignal) =>
    api.get<ChatMessage[]>(`${conversation(conversationId)}/messages`, { signal }),

  /** Resolves with the assistant's reply only; the user's message is saved server-side. */
  sendMessage: (conversationId: string, content: string) =>
    api.post<ChatMessage>(`${conversation(conversationId)}/messages`, { content }),

  deleteConversation: (conversationId: string) => api.delete(conversation(conversationId)),
}
