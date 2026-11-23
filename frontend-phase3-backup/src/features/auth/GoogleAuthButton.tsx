import { useEffect, useRef, useState } from 'react'
import { env } from '@/config/env'
import { loadGoogleIdentity } from '@/features/auth/googleIdentity'
import { useAuth } from '@/features/auth/useAuth'
import { toErrorMessage } from '@/api/errors'

interface GoogleAuthButtonProps {
  onError: (message: string) => void
}

/**
 * "Continue with Google". Rendered only when VITE_GOOGLE_CLIENT_ID is set; the
 * ID token Google returns is exchanged with the backend's POST /auth/google.
 */
export function GoogleAuthButton({ onError }: GoogleAuthButtonProps) {
  const clientId = env.googleClientId
  const { loginWithGoogle } = useAuth()
  const containerRef = useRef<HTMLDivElement>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading')

  // Keep the latest callbacks without re-initialising Google's button on every render.
  const handlers = useRef({ loginWithGoogle, onError })
  useEffect(() => {
    handlers.current = { loginWithGoogle, onError }
  })

  useEffect(() => {
    if (!clientId) return
    let cancelled = false

    loadGoogleIdentity()
      .then((google) => {
        const container = containerRef.current
        if (cancelled || !container) return
        google.accounts.id.initialize({
          client_id: clientId,
          callback: ({ credential }) => {
            handlers.current.loginWithGoogle(credential).catch((error: unknown) => {
              handlers.current.onError(toErrorMessage(error, 'Google sign-in failed. Please try again.'))
            })
          },
        })
        google.accounts.id.renderButton(container, {
          type: 'standard',
          theme: window.matchMedia('(prefers-color-scheme: dark)').matches ? 'filled_black' : 'outline',
          size: 'large',
          text: 'continue_with',
          shape: 'rectangular',
          logo_alignment: 'left',
          width: Math.min(400, Math.max(200, Math.round(container.clientWidth))),
        })
        setStatus('ready')
      })
      .catch(() => {
        if (!cancelled) setStatus('failed')
      })

    return () => {
      cancelled = true
    }
  }, [clientId])

  if (!clientId) return null

  return (
    <div>
      <div ref={containerRef} className="flex min-h-11 justify-center" />
      {status === 'failed' ? (
        <p role="status" className="mt-2 text-center text-sm text-ink-faint">
          Google sign-in couldn't load. You can still use your email and password.
        </p>
      ) : null}
    </div>
  )
}

/** True when Google sign-in is configured; lets pages decide whether to show the divider. */
export const isGoogleSignInEnabled = env.googleClientId !== null
