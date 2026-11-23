import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { clearSession, getSession } from '@/api/session'
import { emptyOverview } from '@/test/fixtures'
import { jsonResponse, stubApi } from '@/test/helpers'
import { renderApp, signIn } from '@/test/render'

afterEach(() => {
  vi.unstubAllGlobals()
  clearSession()
})

describe('route guards', () => {
  it('sends signed-out visitors to the sign-in screen and remembers where they were headed', async () => {
    const router = renderApp('/history')
    expect(await screen.findByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/login')
    expect(router.state.location.state).toEqual({ from: '/history' })
  })

  it('shows the app shell with navigation to signed-in users', async () => {
    signIn()
    stubApi({ 'GET /assessments/': () => jsonResponse(200, { assessments: [], total: 0, skip: 0, limit: 11 }) })
    renderApp('/history')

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
    stubApi({ 'GET /analytics/overview': () => jsonResponse(200, emptyOverview()) })
    const router = renderApp('/login')
    expect(await screen.findByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/dashboard')
  })

  it('shows a not-found page for unknown addresses', async () => {
    renderApp('/nope')
    expect(await screen.findByRole('heading', { name: "We can't find that page" })).toBeInTheDocument()
  })

  it('signs out, ends the session and returns to sign-in', async () => {
    signIn()
    stubApi({
      'GET /analytics/overview': () => jsonResponse(200, emptyOverview()),
      'POST /auth/logout': () => jsonResponse(200, { message: 'Logged out successfully' }),
    })
    renderApp('/dashboard')

    await userEvent.click(await screen.findByRole('button', { name: /sign out/i }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument()
    await waitFor(() => expect(getSession()).toBeNull())
  })
})
