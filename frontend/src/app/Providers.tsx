import { useState, type ReactNode } from 'react'
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import { createQueryClient } from '@/app/queryClient'
import { AuthProvider } from '@/features/auth/AuthProvider'

export function Providers({ children, client }: { children: ReactNode; client?: QueryClient }) {
  const [created] = useState(createQueryClient)
  const queryClient = client ?? created

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>{children}</AuthProvider>
    </QueryClientProvider>
  )
}
