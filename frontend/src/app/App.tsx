import { Suspense } from 'react'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import { ErrorBoundary } from '@/app/ErrorBoundary'
import { Providers } from '@/app/Providers'
import { routes } from '@/app/routes'
import { PageSkeleton } from '@/components/feedback/PageSkeleton'

const router = createBrowserRouter(routes)

export function App() {
  return (
    <ErrorBoundary>
      <Providers>
        <Suspense fallback={<PageSkeleton />}>
          <RouterProvider router={router} />
        </Suspense>
      </Providers>
    </ErrorBoundary>
  )
}
