import { env } from '@/config/env'
import {
  ApiError,
  NETWORK_ERROR_MESSAGE,
  SESSION_EXPIRED_MESSAGE,
  parseErrorBody,
} from '@/api/errors'
import { clearSession, getSession, isTokenExpiring, setSession } from '@/api/session'
import type { TokenResponse } from '@/api/types'

/**
 * Central HTTP client for the ManPath backend.
 *
 * Authentication model (matches backend/app/api/auth.py):
 *  - Access tokens last 15 minutes; refresh tokens rotate on every use.
 *  - Reusing a rotated refresh token revokes the whole session family, so two
 *    refresh calls with the same token must never happen. Refreshes are
 *    therefore single-flight within a tab, serialised across tabs with the Web
 *    Locks API, and skipped when another tab already rotated the tokens.
 */

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
type QueryValue = string | number | boolean | undefined

export interface RequestOptions {
  method?: Method
  body?: unknown
  query?: Record<string, QueryValue>
  /** Attach the bearer token and handle 401s. Defaults to true. */
  auth?: boolean
  signal?: AbortSignal
}

const REFRESH_LOCK_NAME = 'manpath-session-refresh'

function buildUrl(path: string, query?: Record<string, QueryValue>): string {
  const url = new URL(env.apiBaseUrl + path)
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) url.searchParams.set(key, String(value))
    }
  }
  return url.toString()
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

async function safeFetch(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init)
  } catch (error) {
    if (isAbortError(error)) throw error
    throw new ApiError(0, NETWORK_ERROR_MESSAGE, { cause: error })
  }
}

async function readBody(response: Response): Promise<unknown> {
  if (response.status === 204) return undefined
  const text = await response.text()
  if (!text) return undefined
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

async function toApiError(response: Response): Promise<ApiError> {
  const { message, fieldErrors } = parseErrorBody(response.status, await readBody(response))
  return new ApiError(response.status, message, { fieldErrors })
}

/* ───────────────────────── Token refresh ───────────────────────── */

let refreshInFlight: Promise<string | null> | null = null

async function withCrossTabLock<T>(task: () => Promise<T>): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.locks) {
    return navigator.locks.request(REFRESH_LOCK_NAME, task)
  }
  return task()
}

async function performRefresh(staleAccessToken: string | null): Promise<string | null> {
  const current = getSession()
  if (!current) return null

  // Another tab (or an earlier call) may already have rotated the tokens while
  // we waited for the lock. Reusing the old refresh token here would revoke
  // the session, so adopt the newer access token instead.
  if (current.accessToken !== staleAccessToken && !isTokenExpiring(current.accessToken)) {
    return current.accessToken
  }

  const response = await safeFetch(buildUrl('/auth/refresh'), {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token: current.refreshToken }),
  })

  if (response.ok) {
    const tokens = (await readBody(response)) as Partial<TokenResponse> | undefined
    if (!tokens?.access_token || !tokens.refresh_token) {
      throw new ApiError(response.status, 'Unexpected response while renewing your session.')
    }
    setSession({ accessToken: tokens.access_token, refreshToken: tokens.refresh_token })
    return tokens.access_token
  }

  // The refresh token itself was rejected (expired, revoked or reused): the
  // session is over. Server errors are NOT treated that way; the user stays
  // signed in and can retry.
  if (response.status >= 400 && response.status < 500) {
    clearSession('expired')
    return null
  }
  throw await toApiError(response)
}

/**
 * Obtain a fresh access token. Returns null when the session has ended.
 * Concurrent callers share one network request.
 */
export function refreshSession(staleAccessToken: string | null): Promise<string | null> {
  if (!refreshInFlight) {
    refreshInFlight = withCrossTabLock(() => performRefresh(staleAccessToken)).finally(() => {
      refreshInFlight = null
    })
  }
  return refreshInFlight
}

function sessionEndedError(): ApiError {
  return new ApiError(401, SESSION_EXPIRED_MESSAGE)
}

async function getUsableAccessToken(): Promise<string> {
  const session = getSession()
  if (!session) throw sessionEndedError()

  if (!isTokenExpiring(session.accessToken)) return session.accessToken

  const renewed = await refreshSession(session.accessToken)
  if (!renewed) throw sessionEndedError()
  return renewed
}

/* ───────────────────────── Requests ───────────────────────── */

function send(path: string, options: RequestOptions, token: string | null): Promise<Response> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (options.body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`

  return safeFetch(buildUrl(path, options.query), {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    signal: options.signal,
  })
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const useAuth = options.auth ?? true
  let token = useAuth ? await getUsableAccessToken() : null

  let response = await send(path, options, token)

  if (response.status === 401 && useAuth) {
    const renewed = await refreshSession(token)
    if (!renewed) throw sessionEndedError()
    token = renewed
    response = await send(path, options, token)

    if (response.status === 401) {
      // A brand-new token was rejected: the account is no longer usable.
      clearSession('expired')
      throw sessionEndedError()
    }
  }

  if (!response.ok) throw await toApiError(response)

  const body = await readBody(response)
  if (body === undefined && response.status !== 204) {
    throw new ApiError(response.status, 'The server sent an unexpected response.')
  }
  return body as T
}

export const api = {
  get: <T>(path: string, options?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...options, method: 'GET' }),
  post: <T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...options, method: 'POST', body }),
  delete: <T = void>(path: string, options?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...options, method: 'DELETE' }),
}
