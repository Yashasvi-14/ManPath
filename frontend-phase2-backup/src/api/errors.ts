import type { ApiErrorBody, ValidationIssue } from '@/api/types'

export const NETWORK_ERROR_MESSAGE =
  "We can't reach the ManPath server. Check your connection and try again."
export const SERVER_ERROR_MESSAGE = 'Something went wrong on our side. Please try again in a moment.'
export const SESSION_EXPIRED_MESSAGE = 'Your session has ended. Sign in again to continue.'

export type ApiErrorKind = 'network' | 'unauthorized' | 'validation' | 'client' | 'server'

interface ApiErrorOptions {
  fieldErrors?: Record<string, string>
  cause?: unknown
}

export class ApiError extends Error {
  readonly status: number
  /** Validation messages keyed by field name (the last segment of `loc`). */
  readonly fieldErrors: Readonly<Record<string, string>>

  constructor(status: number, message: string, options: ApiErrorOptions = {}) {
    super(message, { cause: options.cause })
    this.name = 'ApiError'
    this.status = status
    this.fieldErrors = options.fieldErrors ?? {}
  }

  get kind(): ApiErrorKind {
    if (this.status === 0) return 'network'
    if (this.status === 401) return 'unauthorized'
    if (this.status === 422) return 'validation'
    if (this.status >= 500) return 'server'
    return 'client'
  }

  get isUnauthorized(): boolean {
    return this.status === 401
  }
}

function isIssueList(detail: unknown): detail is ValidationIssue[] {
  return (
    Array.isArray(detail) &&
    detail.every((item) => typeof item === 'object' && item !== null && 'msg' in item)
  )
}

/** Turn a FastAPI error body into a user-facing message plus per-field errors. */
export function parseErrorBody(
  status: number,
  body: unknown,
): { message: string; fieldErrors: Record<string, string> } {
  const detail = (body as ApiErrorBody | null)?.detail

  // Never surface raw server-side details for 5xx responses, except when the
  // backend deliberately returns a user-ready sentence (e.g. chat's 503).
  if (status >= 500 && status !== 503) {
    return { message: SERVER_ERROR_MESSAGE, fieldErrors: {} }
  }

  if (isIssueList(detail)) {
    const fieldErrors: Record<string, string> = {}
    for (const issue of detail) {
      const field = [...issue.loc].reverse().find((part) => typeof part === 'string')
      if (typeof field === 'string' && field !== 'body' && !(field in fieldErrors)) {
        fieldErrors[field] = issue.msg
      }
    }
    return { message: 'Some of the details need attention.', fieldErrors }
  }

  if (typeof detail === 'string' && detail.trim()) {
    return { message: detail, fieldErrors: {} }
  }

  return {
    message: status >= 500 ? SERVER_ERROR_MESSAGE : 'The request could not be completed.',
    fieldErrors: {},
  }
}

export function toErrorMessage(error: unknown, fallback = SERVER_ERROR_MESSAGE): string {
  if (error instanceof ApiError) return error.message
  return fallback
}
