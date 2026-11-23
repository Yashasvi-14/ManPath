import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '@/api/queryKeys'
import { chatService } from '@/api/services/chat'

export function useConversations() {
  return useQuery({
    queryKey: queryKeys.chat.conversations,
    queryFn: ({ signal }) => chatService.listConversations(signal),
  })
}

export function useConversationMessages(conversationId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.chat.messages(conversationId ?? ''),
    queryFn: ({ signal }) => chatService.listMessages(conversationId ?? '', signal),
    enabled: Boolean(conversationId),
  })
}

export function useCreateConversation() {
  return useMutation({ mutationFn: () => chatService.createConversation() })
}

export function useDeleteConversation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (conversationId: string) => chatService.deleteConversation(conversationId),
    onSuccess: (_result, conversationId) => {
      queryClient.removeQueries({ queryKey: queryKeys.chat.messages(conversationId) })
      void queryClient.invalidateQueries({ queryKey: queryKeys.chat.conversations })
    },
  })
}

interface SendVariables {
  conversationId: string
  content: string
}

/**
 * Sends a message. The backend saves the person's message before it asks the model for a reply and
 * returns only the reply, so after the request settles (either way) the thread is re-read and the
 * screen shows exactly what was saved. The mutation stays pending until that re-read finishes, which
 * lets the page show the in-flight message itself without ever writing guesses into the cache.
 */
export function useSendMessage() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ conversationId, content }: SendVariables) => chatService.sendMessage(conversationId, content),
    onSettled: (_reply, _error, { conversationId }) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.chat.messages(conversationId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.chat.conversations }),
      ]),
  })
}
