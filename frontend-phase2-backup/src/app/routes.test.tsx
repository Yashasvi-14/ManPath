import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { Providers } from '@/app/Providers'
import { routes } from '@/app/routes'
import { clearSession, getSession, setSession } from '@/api/session'
import { jsonResponse, makeJwt, stubFetch } from '@/test/helpers'

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(
    <Providers>
      <RouterProvider router={router} />
    </Providers>,
  )
  return router
}

function signIn() {
  setSession({ accessToken: makeJwt(600), refreshToken: 'refresh-1' })
}

afterEach(() => {
  vi.unstubAllGlobals()
  clearSession()
})

describe('route guards', () => {
  it('sends signed-out visitors to the sign-in screen', async () => {
    const router = renderAt('/history')
    expect(await screen.findByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/login')
    expect(router.state.location.state).toEqual({ from: '/history' })
  })

  it('shows the app shell with navigation to signed-in users', async () => {
    signIn()
    renderAt('/history')

    expect(await screen.findByRole('heading', { level: 1, name: 'History' })).toBeInTheDocument()
    const nav = screen.getByRole('navigation', { name: 'Main' })
    for (const label of ['Dashboard', 'History', 'Analytics', 'Assistant', 'What-if']) {
      expect(nav).toHaveTextContent(label)
    }
    expect(screen.getByRole('link', { name: 'History' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: /new assessment/i })).toHaveAttribute('href', '/assessment')
  })

  it('redirects signed-in users away from the sign-in screen', async () => {
    signIn()
    const router = renderAt('/login')
    expect(await screen.findByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/dashboard')
  })

  it('lets the emailed verification link open without a session', async () => {
    const router = renderAt('/verify-email?token=abc')
    expect(await screen.findByRole('heading', { level: 1, name: 'Verify your email' })).toBeInTheDocument()
    expect(router.state.location.search).toBe('?token=abc')
  })

  it('shows a not-found page for unknown addresses', async () => {
    renderAt('/nope')
    expect(await screen.findByRole('heading', { name: "We can't find that page" })).toBeInTheDocument()
  })

  it('signs out, ends the session and returns to sign-in', async () => {
    signIn()
    stubFetch(() => jsonResponse(200, { message: 'Logged out successfully' }))
    renderAt('/dashboard')

    await userEvent.click(await screen.findByRole('button', { name: /sign out/i }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument()
    await waitFor(() => expect(getSession()).toBeNull())
  })
})
