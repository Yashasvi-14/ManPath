/**
 * Browser session storage for the backend's JWT pair.
 *
 * The backend returns tokens in the JSON body (no cookies), so they live in
 * localStorage. That trades some XSS exposure for a working session across
 * reloads and tabs; mitigations are a short access-token lifetime (15 min),
 * rotating refresh tokens, and the app rendering no untrusted HTML.
 *
 * localStorage is the source of truth so that several tabs share one session.
 */

const STORAGE_KEY = 'manpath.session.v1'

export interface Session {
  accessToken: string
  refreshToken: string
}

export type SessionEndReason = 'expired'

type Listener = () => void

const listeners = new Set<Listener>()
let memorySession: Session | null = null // fallback when storage is unavailable
let pendingNotice: SessionEndReason | null = null

function storage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null
  } catch {
    return null
  }
}

function isSession(value: unknown): value is Session {
  if (typeof value !== 'object' || value === null) return false
  const candidate = value as Partial<Session>
  return typeof candidate.accessToken === 'string' && typeof candidate.refreshToken === 'string'
}

export function getSession(): Session | null {
  const store = storage()
  if (!store) return memorySession
  try {
    const raw = store.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    return isSession(parsed) ? parsed : null
  } catch {
    return null
  }
}

function notify(): void {
  listeners.forEach((listener) => listener())
}

export function setSession(session: Session): void {
  const store = storage()
  if (store) {
    try {
      store.setItem(STORAGE_KEY, JSON.stringify(session))
    } catch {
      memorySession = session
    }
  } else {
    memorySession = session
  }
  pendingNotice = null
  notify()
}

export function clearSession(reason?: SessionEndReason): void {
  memorySession = null
  const store = storage()
  try {
    store?.removeItem(STORAGE_KEY)
  } catch {
    /* nothing to clear */
  }
  pendingNotice = reason ?? null
  notify()
}

export function hasSession(): boolean {
  return getSession() !== null
}

/** Non-consuming read; cleared by the next sign-in or sign-out. Safe under StrictMode double-rendering. */
export function peekSessionNotice(): SessionEndReason | null {
  return pendingNotice
}

/** Read-once message for the sign-in screen ("Your session has ended"). */
export function consumeSessionNotice(): SessionEndReason | null {
  const notice = pendingNotice
  pendingNotice = null
  return notice
}

/** Subscribe to session changes in this tab and (via `storage` events) in others. */
export function subscribeSession(listener: Listener): () => void {
  listeners.add(listener)
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === STORAGE_KEY) listener()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

/* ───────────── JWT expiry (read-only; the backend verifies signatures) ───────────── */

export function getTokenExpiry(token: string): number | null {
  const payload = token.split('.')[1]
  if (!payload) return null
  try {
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=')
    const decoded = JSON.parse(atob(padded)) as { exp?: unknown }
    return typeof decoded.exp === 'number' ? decoded.exp * 1000 : null
  } catch {
    return null
  }
}

/** True when the token is expired or expires within `skewMs`. Tokens without a readable expiry are treated as valid; the 401 path covers them. */
export function isTokenExpiring(token: string, skewMs = 30_000, now = Date.now()): boolean {
  const expiry = getTokenExpiry(token)
  return expiry === null ? false : expiry - skewMs <= now
}
