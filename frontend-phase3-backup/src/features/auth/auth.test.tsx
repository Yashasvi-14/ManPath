import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { clearSession, getSession } from '@/api/session'
import { emptyOverview } from '@/test/fixtures'
import { bodyOf, calledPaths, jsonResponse, makeJwt, stubApi } from '@/test/helpers'
import { renderApp } from '@/test/render'

afterEach(() => vi.unstubAllGlobals())

describe('login', () => {
  it('asks for what is missing before calling the server', async () => {
    const fetchMock = stubApi({})
    renderApp('/login')

    await userEvent.click(await screen.findByRole('button', { name: 'Sign in' }))

    expect(await screen.findByText('Enter your email address.')).toBeInTheDocument()
    expect(screen.getByText('Enter your password.')).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('rejects a malformed email', async () => {
    stubApi({})
    renderApp('/login')
    await userEvent.type(await screen.findByLabelText('Email'), 'not-an-email')
    await userEvent.type(screen.getByLabelText('Password'), 'whatever')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByText(/valid email address/i)).toBeInTheDocument()
  })

  it('signs in, stores the session and lands on the dashboard', async () => {
    const fetchMock = stubApi({
      'POST /auth/login': () =>
        jsonResponse(200, { access_token: makeJwt(900), refresh_token: 'r-1', token_type: 'bearer' }),
      'GET /analytics/overview': () => jsonResponse(200, emptyOverview()),
    })
    const router = renderApp('/login')

    await userEvent.type(await screen.findByLabelText('Email'), 'student@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'correct-horse-battery')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/dashboard')
    expect(getSession()?.refreshToken).toBe('r-1')
    expect(bodyOf(fetchMock, 'POST /auth/login')).toEqual({ email: 'student@example.com', password: 'correct-horse-battery' })
  })

  it('returns the person to the page they were headed for', async () => {
    stubApi({
      'POST /auth/login': () => jsonResponse(200, { access_token: makeJwt(900), refresh_token: 'r-1', token_type: 'bearer' }),
      'GET /assessments/': () => jsonResponse(200, { assessments: [], total: 0, skip: 0, limit: 1 }),
    })
    const router = renderApp('/assessment/result')

    await userEvent.type(await screen.findByLabelText('Email'), 'student@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'correct-horse-battery')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Your result' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/assessment/result')
  })

  it('explains a 401 without claiming to know why (wrong password and unverified look identical)', async () => {
    stubApi({ 'POST /auth/login': () => jsonResponse(401, { detail: 'Invalid email or password' }) })
    renderApp('/login')

    await userEvent.type(await screen.findByLabelText('Email'), 'student@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'wrong-password-here')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(/don't match/i)
    expect(alert).toHaveTextContent(/hasn't been verified/i)
    expect(getSession()).toBeNull()
  })

  it('reports an unreachable server', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    renderApp('/login')

    await userEvent.type(await screen.findByLabelText('Email'), 'student@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'correct-horse-battery')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/can't reach the manpath server/i)
  })

  it('says so when a session ended on its own', async () => {
    clearSession('expired')
    renderApp('/login')
    expect(await screen.findByText(/your session has ended/i)).toBeInTheDocument()
  })

  it('can show and hide the password', async () => {
    renderApp('/login')
    const password = await screen.findByLabelText('Password')
    expect(password).toHaveAttribute('type', 'password')
    await userEvent.click(screen.getByRole('button', { name: 'Show password' }))
    expect(password).toHaveAttribute('type', 'text')
  })

  it('hides Google sign-in when no client ID is configured', async () => {
    renderApp('/login')
    await screen.findByRole('heading', { level: 1, name: 'Sign in' })
    expect(screen.queryByRole('separator')).not.toBeInTheDocument()
  })
})

describe('register', () => {
  async function fill(values: { name?: string; email?: string; password?: string; confirm?: string }) {
    const { name = 'Priya Sharma', email = 'priya@example.com', password = 'correct-horse-battery', confirm = password } = values
    await userEvent.type(await screen.findByLabelText('Full name'), name)
    await userEvent.type(screen.getByLabelText('Email'), email)
    await userEvent.type(screen.getByLabelText('Password'), password)
    await userEvent.type(screen.getByLabelText('Confirm password'), confirm)
  }

  it('enforces the backend limits on name and password', async () => {
    stubApi({})
    renderApp('/register')
    await fill({ name: 'P', password: 'short', confirm: 'short' })
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByText(/at least 2 characters/i)).toBeInTheDocument()
    expect(screen.getByText('Use at least 12 characters.')).toBeInTheDocument()
  })

  it('catches a mismatched confirmation', async () => {
    stubApi({})
    renderApp('/register')
    await fill({ password: 'correct-horse-battery', confirm: 'correct-horse-batter' })
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByText("Those passwords don't match.")).toBeInTheDocument()
  })

  it('registers, sends only what the backend expects, and tells the person to check their email', async () => {
    const fetchMock = stubApi({
      'POST /auth/register': () => jsonResponse(202, { message: 'If registration can be completed, a verification email will be sent.' }),
    })
    renderApp('/register')
    await fill({})
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Check your email' })).toBeInTheDocument()
    expect(screen.getByText('priya@example.com')).toBeInTheDocument()
    expect(screen.getByText(/expires after 30 minutes/i)).toBeInTheDocument()
    expect(bodyOf(fetchMock, 'POST /auth/register')).toEqual({
      full_name: 'Priya Sharma',
      email: 'priya@example.com',
      password: 'correct-horse-battery',
    })
  })

  it('shows server-side field errors on the right field', async () => {
    stubApi({
      'POST /auth/register': () =>
        jsonResponse(422, { detail: [{ loc: ['body', 'email'], msg: 'value is not a valid email address', type: 'value_error' }] }),
    })
    renderApp('/register')
    await fill({})
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByText('value is not a valid email address')).toBeInTheDocument()
  })
})

describe('verify email', () => {
  it('verifies the emailed token exactly once, even under StrictMode', async () => {
    const fetchMock = stubApi({ 'POST /auth/verify-email': () => jsonResponse(200, { message: 'Email verified successfully' }) })
    renderApp('/verify-email?token=abc123', { strict: true })

    expect(await screen.findByRole('heading', { level: 1, name: 'Email verified' })).toBeInTheDocument()
    expect(calledPaths(fetchMock).filter((path) => path === '/auth/verify-email')).toHaveLength(1)
    expect(bodyOf(fetchMock, 'POST /auth/verify-email')).toEqual({ token: 'abc123' })
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login')
  })

  it('explains an invalid, expired or used link', async () => {
    stubApi({ 'POST /auth/verify-email': () => jsonResponse(400, { detail: 'Invalid or expired verification token' }) })
    renderApp('/verify-email?token=stale')

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Invalid or expired verification token')
    expect(alert).toHaveTextContent(/already verified/i)
  })

  it('does not call the server when the link has no token', async () => {
    const fetchMock = stubApi({})
    renderApp('/verify-email')
    expect(await screen.findByRole('alert')).toHaveTextContent(/incomplete/i)
    await waitFor(() => expect(fetchMock).not.toHaveBeenCalled())
  })
})
