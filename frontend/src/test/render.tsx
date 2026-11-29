import { StrictMode } from 'react'
import { QueryClient } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { Providers } from '@/app/Providers'
import { routes } from '@/app/routes'
import { setSession } from '@/api/session'
import { makeJwt } from '@/test/helpers'

type Entry = string | { pathname: string; state?: unknown }

/** Render the real route table, as the browser would, starting at `entry`. */
/** `staleTime` defaults to 0 (always refetch); raise it to prove cached data is reused or discarded. */
export function renderApp(entry: Entry, options: { strict?: boolean; staleTime?: number } = {}) {
  const router = createMemoryRouter(routes, { initialEntries: [entry] })
  const app = (
    <Providers client={new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false, staleTime: options.staleTime ?? 0 } } })}>
      <RouterProvider router={router} />
    </Providers>
  )
  render(options.strict ? <StrictMode>{app}</StrictMode> : app)
  return router
}

export function signIn() {
  setSession({ accessToken: makeJwt(600), refreshToken: 'refresh-1' })
}
