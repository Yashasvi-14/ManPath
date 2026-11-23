import { isRouteErrorResponse, useRouteError } from 'react-router-dom'
import { ErrorState } from '@/components/feedback/ErrorState'

/** Router-level error element: failed lazy chunks, loader errors and render errors. */
export function RouteError() {
  const error = useRouteError()
  const notFound = isRouteErrorResponse(error) && error.status === 404

  if (error instanceof Error) console.error('[ManPath] Route error', error)

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg items-center px-4">
      <ErrorState
        title={notFound ? "We can't find that page" : 'This page failed to load'}
        message={
          notFound
            ? 'The link may be out of date.'
            : 'Check your connection and reload. If it keeps happening, the app may have been updated and needs a fresh load.'
        }
        onRetry={() => window.location.reload()}
        retryLabel="Reload page"
        className="w-full"
      />
    </div>
  )
}
