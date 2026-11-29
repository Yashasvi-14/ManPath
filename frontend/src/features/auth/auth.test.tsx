import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { clearSession, getSession } from '@/api/session'
import { emptyOverview } from '@/test/fixtures'
import { authorization, bodyOf, calledPaths, jsonResponse, makeJwt, stubApi } from '@/test/helpers'
import { renderApp } from '@/test/render'

afterEach(() => vi.unstubAllGlobals())

/** The server's GET /auth/config answer. */
const config = (required: boolean) => ({
  'GET /auth/config': () => jsonResponse(200, { email_verification_required: required }),
})

describe('login', () => {
  it('asks for what is missing before calling the server', async () => {
    const fetchMock = stubApi(config(true))
    renderApp('/login')

    await userEvent.click(await screen.findByRole('button', { name: 'Sign in' }))

    expect(await screen.findByText('Enter your email address.')).toBeInTheDocument()
    expect(screen.getByText('Enter your password.')).toBeInTheDocument()
    expect(calledPaths(fetchMock)).not.toContain('/auth/login')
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
    stubApi({ ...config(true), 'POST /auth/login': () => jsonResponse(401, { detail: 'Invalid email or password' }) })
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
      ...config(true),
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


describe('when the server does not require email verification', () => {
  const tokens = () => jsonResponse(200, { access_token: makeJwt(900), refresh_token: 'r-bypass', token_type: 'bearer' })
  const bypassRoutes = () => ({
    ...config(false),
    'POST /auth/register': () => jsonResponse(202, { message: 'If registration can be completed, you can sign in now.' }),
    'POST /auth/login': tokens,
    'GET /analytics/overview': () => jsonResponse(200, emptyOverview()),
  })

  async function fillRegistration(user: ReturnType<typeof userEvent.setup>) {
    await user.type(await screen.findByLabelText('Full name'), 'Priya Sharma')
    await user.type(screen.getByLabelText('Email'), 'priya@example.com')
    await user.type(screen.getByLabelText('Password'), 'correct-horse-battery')
    await user.type(screen.getByLabelText('Confirm password'), 'correct-horse-battery')
  }

  it('signs the new account straight in and opens the dashboard, with no check-your-email screen', async () => {
    const fetchMock = stubApi(bypassRoutes())
    const router = renderApp('/register')
    const user = userEvent.setup()
    await fillRegistration(user)
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/dashboard')
    expect(screen.queryByText('Check your email')).not.toBeInTheDocument()
    expect(getSession()?.refreshToken).toBe('r-bypass')

    const paths = calledPaths(fetchMock)
    expect(paths.indexOf('/auth/config')).toBeLessThan(paths.indexOf('/auth/register'))
    expect(paths.indexOf('/auth/register')).toBeLessThan(paths.indexOf('/auth/login'))
    expect(paths).not.toContain('/auth/verify-email')
    expect(bodyOf(fetchMock, 'POST /auth/login')).toEqual({ email: 'priya@example.com', password: 'correct-horse-battery' })
  })

  it("doesn't claim an account exists when the automatic sign-in is refused (the email may already be taken)", async () => {
    stubApi({ ...bypassRoutes(), 'POST /auth/login': () => jsonResponse(401, { detail: 'Invalid email or password' }) })
    const router = renderApp('/register')
    const user = userEvent.setup()
    await fillRegistration(user)
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent("couldn't sign you in automatically")
    expect(alert).toHaveTextContent('If you already have an account')
    expect(alert).not.toHaveTextContent(/created|registered successfully/i)
    expect(router.state.location.pathname).toBe('/register')
    expect(getSession()).toBeNull()
  })

  it('reports a network failure during the automatic sign-in', async () => {
    let loginCalls = 0
    stubApi({ ...bypassRoutes(), 'POST /auth/login': () => (++loginCalls ? Promise.reject(new TypeError('Failed to fetch')) : tokens()) })
    renderApp('/register')
    const user = userEvent.setup()
    await fillRegistration(user)
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/can't reach the manpath server/i)
  })

  it("doesn't blame verification when sign-in fails", async () => {
    stubApi({ ...config(false), 'POST /auth/login': () => jsonResponse(401, { detail: 'Invalid email or password' }) })
    renderApp('/login')
    await userEvent.type(await screen.findByLabelText('Email'), 'student@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'wrong-password-here')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent("That email and password don't match.")
    expect(alert).not.toHaveTextContent(/verif/i)
  })

  it('still opens an old emailed verification link', async () => {
    stubApi({ ...config(false), 'POST /auth/verify-email': () => jsonResponse(200, { message: 'Email verified successfully' }) })
    renderApp('/verify-email?token=old-link-token')
    expect(await screen.findByRole('heading', { level: 1, name: 'Email verified' })).toBeInTheDocument()
  })
})

describe('the verification setting reaches the screens consistently', () => {
  it('keeps the original flow when verification is required', async () => {
    const fetchMock = stubApi({
      ...config(true),
      'POST /auth/register': () => jsonResponse(202, { message: 'ok' }),
    })
    renderApp('/register')
    const user = userEvent.setup()
    await user.type(await screen.findByLabelText('Full name'), 'Priya Sharma')
    await user.type(screen.getByLabelText('Email'), 'priya@example.com')
    await user.type(screen.getByLabelText('Password'), 'correct-horse-battery')
    await user.type(screen.getByLabelText('Confirm password'), 'correct-horse-battery')
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Check your email' })).toBeInTheDocument()
    expect(calledPaths(fetchMock)).not.toContain('/auth/login') // never signs in without verification
    expect(getSession()).toBeNull()
  })

  it.each([
    ['the request fails', () => jsonResponse(500, { detail: 'x' })],
    ['the server is an older version without the endpoint', () => jsonResponse(404, { detail: 'Not Found' })],
    ['the answer is malformed', () => jsonResponse(200, { unexpected: true })],
  ])('falls back to the strict flow when %s', async (_name, answer) => {
    const fetchMock = stubApi({ 'GET /auth/config': answer, 'POST /auth/register': () => jsonResponse(202, { message: 'ok' }) })
    renderApp('/register')
    const user = userEvent.setup()
    await user.type(await screen.findByLabelText('Full name'), 'Priya Sharma')
    await user.type(screen.getByLabelText('Email'), 'priya@example.com')
    await user.type(screen.getByLabelText('Password'), 'correct-horse-battery')
    await user.type(screen.getByLabelText('Confirm password'), 'correct-horse-battery')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Create account' })).toBeEnabled())
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Check your email' })).toBeInTheDocument()
    expect(calledPaths(fetchMock)).not.toContain('/auth/login')
  })

  it('waits for the answer before allowing sign-up, so a fast click can not take the wrong path', async () => {
    let release: () => void = () => {}
    const gate = new Promise<void>((resolve) => (release = resolve))
    stubApi({ 'GET /auth/config': async () => (await gate, jsonResponse(200, { email_verification_required: false })) })
    renderApp('/register')

    expect(await screen.findByRole('button', { name: 'Create account' })).toBeDisabled()
    release()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Create account' })).toBeEnabled())
  })

  it('asks once, without credentials, and reuses the answer across sign-in and sign-up', async () => {
    const fetchMock = stubApi(config(true))
    renderApp('/login')
    await userEvent.click(await screen.findByRole('link', { name: 'Create an account' }))
    await screen.findByRole('heading', { level: 1, name: 'Create your account' })

    const requests = fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/auth/config'))
    expect(requests).toHaveLength(1)
    expect(authorization(requests[0]?.[1])).toBeUndefined()
  })
})
