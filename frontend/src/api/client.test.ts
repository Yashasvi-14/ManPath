import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '@/api/client'
import { ApiError } from '@/api/errors'
import { authService } from '@/api/services/auth'
import { clearSession, consumeSessionNotice, getSession, setSession } from '@/api/session'
import { authorization, calledPaths, jsonResponse, makeJwt, stubFetch } from '@/test/helpers'

const OLD = makeJwt(600, 'old')
const NEW = makeJwt(900, 'new')

beforeEach(() => {
  setSession({ accessToken: OLD, refreshToken: 'refresh-1' })
})

afterEach(() => {
  vi.unstubAllGlobals()
  clearSession()
  consumeSessionNotice()
})

describe('authentication', () => {
  it('sends the access token as a bearer header', async () => {
    const fetchMock = stubFetch(() => jsonResponse(200, { ok: true }))
    await api.get('/analytics/overview')
    expect(authorization(fetchMock.mock.calls[0]?.[1])).toBe(`Bearer ${OLD}`)
  })

  it('fails without a network call when there is no session', async () => {
    clearSession()
    const fetchMock = stubFetch(() => jsonResponse(200, {}))
    await expect(api.get('/analytics/overview')).rejects.toMatchObject({ status: 401 })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('does not attach a token to public endpoints', async () => {
    const fetchMock = stubFetch(() => jsonResponse(202, { message: 'ok' }))
    await authService.register({ email: 'a@b.co', password: 'x'.repeat(12), full_name: 'Ada Lovelace' })
    expect(authorization(fetchMock.mock.calls[0]?.[1])).toBeUndefined()
  })
})

describe('token refresh', () => {
  it('refreshes once on a 401, stores the rotated pair and retries', async () => {
    const fetchMock = stubFetch((url, init) => {
      if (url.pathname === '/auth/refresh') {
        expect(JSON.parse(String(init.body))).toEqual({ refresh_token: 'refresh-1' })
        return jsonResponse(200, { access_token: NEW, refresh_token: 'refresh-2', token_type: 'bearer' })
      }
      return authorization(init) === `Bearer ${NEW}` ? jsonResponse(200, { ok: true }) : jsonResponse(401, { detail: 'Invalid or expired token' })
    })

    await expect(api.get('/analytics/overview')).resolves.toEqual({ ok: true })
    expect(calledPaths(fetchMock)).toEqual(['/analytics/overview', '/auth/refresh', '/analytics/overview'])
    expect(getSession()).toEqual({ accessToken: NEW, refreshToken: 'refresh-2' })
  })

  it('shares one refresh between concurrent requests (reuse would revoke the session)', async () => {
    let refreshCalls = 0
    stubFetch(async (url, init) => {
      if (url.pathname === '/auth/refresh') {
        refreshCalls += 1
        await new Promise((resolve) => setTimeout(resolve, 10))
        return jsonResponse(200, { access_token: NEW, refresh_token: 'refresh-2', token_type: 'bearer' })
      }
      return authorization(init) === `Bearer ${NEW}` ? jsonResponse(200, { path: url.pathname }) : jsonResponse(401, { detail: 'expired' })
    })

    const results = await Promise.all([
      api.get('/assessments/'),
      api.get('/analytics/overview'),
      api.get('/chat/conversations'),
    ])

    expect(refreshCalls).toBe(1)
    expect(results).toHaveLength(3)
  })

  it('refreshes before sending when the access token is about to expire', async () => {
    setSession({ accessToken: makeJwt(5), refreshToken: 'refresh-1' })
    const fetchMock = stubFetch((url) =>
      url.pathname === '/auth/refresh'
        ? jsonResponse(200, { access_token: NEW, refresh_token: 'refresh-2', token_type: 'bearer' })
        : jsonResponse(200, { ok: true }),
    )

    await api.get('/analytics/overview')
    expect(calledPaths(fetchMock)).toEqual(['/auth/refresh', '/analytics/overview'])
    expect(authorization(fetchMock.mock.calls[1]?.[1])).toBe(`Bearer ${NEW}`)
  })

  it('adopts tokens another tab already rotated instead of reusing the refresh token', async () => {
    let first = true
    const fetchMock = stubFetch((url, init) => {
      if (url.pathname === '/auth/refresh') return jsonResponse(500)
      if (first) {
        first = false
        // Simulate another tab completing a refresh while this request was in flight.
        setSession({ accessToken: NEW, refreshToken: 'refresh-2' })
        return jsonResponse(401, { detail: 'expired' })
      }
      return authorization(init) === `Bearer ${NEW}` ? jsonResponse(200, { ok: true }) : jsonResponse(401)
    })

    await expect(api.get('/analytics/overview')).resolves.toEqual({ ok: true })
    expect(calledPaths(fetchMock)).not.toContain('/auth/refresh')
  })

  it('ends the session when the refresh token is rejected', async () => {
    stubFetch((url) =>
      url.pathname === '/auth/refresh'
        ? jsonResponse(401, { detail: 'Invalid, expired, or revoked refresh token' })
        : jsonResponse(401, { detail: 'expired' }),
    )

    await expect(api.get('/analytics/overview')).rejects.toMatchObject({ status: 401 })
    expect(getSession()).toBeNull()
    expect(consumeSessionNotice()).toBe('expired')
  })

  it('keeps the session when the server fails during refresh', async () => {
    stubFetch((url) => (url.pathname === '/auth/refresh' ? jsonResponse(500) : jsonResponse(401)))

    await expect(api.get('/analytics/overview')).rejects.toMatchObject({ status: 500 })
    expect(getSession()?.refreshToken).toBe('refresh-1')
  })

  it('ends the session if a freshly issued token is still rejected', async () => {
    stubFetch((url) =>
      url.pathname === '/auth/refresh'
        ? jsonResponse(200, { access_token: NEW, refresh_token: 'refresh-2', token_type: 'bearer' })
        : jsonResponse(401, { detail: 'User not found or inactive' }),
    )

    await expect(api.get('/analytics/overview')).rejects.toMatchObject({ status: 401 })
    expect(getSession()).toBeNull()
  })
})

describe('error handling', () => {
  it('reports unreachable servers as network errors', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    const error = await api.get('/analytics/overview').catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 0, kind: 'network' })
  })

  it('maps request-validation errors to fields', async () => {
    stubFetch(() =>
      jsonResponse(422, {
        detail: [
          { loc: ['body', 'Study_Hours'], msg: 'Input should be greater than or equal to 0', type: 'greater_than_equal' },
        ],
      }),
    )
    const error = (await api.post('/predict', {}).catch((e: unknown) => e)) as ApiError
    expect(error.kind).toBe('validation')
    expect(error.fieldErrors).toEqual({ Study_Hours: 'Input should be greater than or equal to 0' })
  })

  it('passes through the message of a string detail on client errors', async () => {
    stubFetch(() => jsonResponse(404, { detail: 'Assessment not found' }))
    await expect(api.get('/assessments/abc')).rejects.toMatchObject({ message: 'Assessment not found' })
  })

  it('keeps the chat 503 sentence but hides other server details', async () => {
    stubFetch(() => jsonResponse(503, { detail: 'The AI assistant is temporarily unavailable.' }))
    await expect(api.post('/chat/x', {})).rejects.toMatchObject({
      message: 'The AI assistant is temporarily unavailable.',
    })

    stubFetch(() => jsonResponse(500, { detail: 'Traceback (most recent call last)…' }))
    const error = (await api.get('/analytics/overview').catch((e: unknown) => e)) as ApiError
    expect(error.message).not.toContain('Traceback')
  })

  it('resolves 204 responses with no body', async () => {
    stubFetch(() => new Response(null, { status: 204 }))
    await expect(api.delete('/chat/conversations/1')).resolves.toBeUndefined()
  })
})

describe('sign out', () => {
  it('ends the local session even if the server cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')))
    await authService.logout()
    expect(getSession()).toBeNull()
  })
})
