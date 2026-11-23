/**
 * Typed, validated access to Vite environment variables.
 * Nothing else in the app should read `import.meta.env` directly.
 */

function readString(value: string | undefined): string | null {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}

function readNumber(name: string, value: string | undefined): number | null {
  const raw = readString(value)
  if (raw === null) return null
  const parsed = Number(raw)
  if (!Number.isFinite(parsed)) {
    console.warn(`[ManPath] Ignoring ${name}: "${raw}" is not a finite number.`)
    return null
  }
  return parsed
}

const DEFAULT_API_BASE_URL = 'http://127.0.0.1:8000'

export const env = {
  /** Backend origin, without a trailing slash. */
  apiBaseUrl: (
    readString(import.meta.env.VITE_API_BASE_URL) ?? DEFAULT_API_BASE_URL
  ).replace(/\/+$/, ''),
  /** When null, Google sign-in is hidden. */
  googleClientId: readString(import.meta.env.VITE_GOOGLE_CLIENT_ID),
  scoreScaleMin: readNumber('VITE_SCORE_SCALE_MIN', import.meta.env.VITE_SCORE_SCALE_MIN),
  scoreScaleMax: readNumber('VITE_SCORE_SCALE_MAX', import.meta.env.VITE_SCORE_SCALE_MAX),
} as const
