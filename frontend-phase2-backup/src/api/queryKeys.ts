export const queryKeys = {
  analytics: ['analytics', 'overview'] as const,
  assessments: {
    all: ['assessments'] as const,
    list: (skip: number, limit: number) => ['assessments', 'list', { skip, limit }] as const,
    detail: (id: string) => ['assessments', 'detail', id] as const,
  },
  chat: {
    conversations: ['chat', 'conversations'] as const,
    messages: (conversationId: string) => ['chat', 'messages', conversationId] as const,
  },
} as const
