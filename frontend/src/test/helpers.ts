import { vi, type Mock } from 'vitest'

function base64Url(value: object): string {
  return btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** An unsigned JWT with an `exp` claim; the client only reads the expiry. */
export function makeJwt(expiresInSeconds: number, subject = 'user-1'): string {
  const exp = Math.floor(Date.now() / 1000) + expiresInSeconds
  return `${base64Url({ alg: 'HS256', typ: 'JWT' })}.${base64Url({ sub: subject, exp })}.signature`
}

export function jsonResponse(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

export type FetchHandler = (url: URL, init: RequestInit) => Response | Promise<Response>

/** Replace global fetch with a handler and return the mock for assertions. */
export function stubFetch(handler: FetchHandler): Mock<typeof fetch> {
  const mock = vi.fn<typeof fetch>((input, init) =>
    Promise.resolve(handler(new URL(String(input)), init ?? {})),
  )
  vi.stubGlobal('fetch', mock)
  return mock
}

export function authorization(init: RequestInit | undefined): string | undefined {
  return (init?.headers as Record<string, string> | undefined)?.Authorization
}

export function calledPaths(mock: Mock<typeof fetch>): string[] {
  return mock.mock.calls.map(([input]) => new URL(String(input)).pathname)
}

type RouteHandler = (init: RequestInit, url: URL) => Response | Promise<Response>

/** Stub fetch by "METHOD /path". Anything unlisted fails loudly with a 599 so tests can't pass by accident. */
export function stubApi(routes: Record<string, RouteHandler>): Mock<typeof fetch> {
  return stubFetch((url, init) => {
    const key = `${init.method ?? 'GET'} ${url.pathname}`
    const handler = routes[key]
    return handler ? handler(init, url) : jsonResponse(599, { detail: `Unexpected request: ${key}` })
  })
}

export function bodyOf(mock: Mock<typeof fetch>, key: string): unknown {
  const call = mock.mock.calls.find(([input, init]) => `${init?.method ?? 'GET'} ${new URL(String(input)).pathname}` === key)
  return call?.[1]?.body ? JSON.parse(String(call[1].body)) : undefined
}
