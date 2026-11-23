import { QueryClient } from '@tanstack/react-query'
import { ApiError } from '@/api/errors'

/** One automatic retry covers a network blip; beyond that, show the error and let the person retry. */
const MAX_RETRIES = 1

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        // Retrying a 4xx (bad input, missing record, ended session) can't help.
        retry: (failureCount, error) => {
          if (error instanceof ApiError && error.status >= 400 && error.status < 500) return false
          return failureCount < MAX_RETRIES
        },
      },
      mutations: { retry: false },
    },
  })
}
