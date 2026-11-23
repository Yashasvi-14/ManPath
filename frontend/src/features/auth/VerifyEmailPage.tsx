import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CheckCircle2 } from 'lucide-react'
import { toErrorMessage } from '@/api/errors'
import { authService } from '@/api/services/auth'
import { AuthHeading } from '@/components/layout/AuthHeading'
import { ErrorState } from '@/components/feedback/ErrorState'
import { buttonStyles } from '@/components/ui/buttonStyles'
import { Card } from '@/components/ui/Card'
import { Spinner } from '@/components/ui/Spinner'

type State = { status: 'verifying' } | { status: 'verified' } | { status: 'failed'; message: string }

const MISSING_TOKEN = 'This verification link is incomplete. Open the full link from your email.'

/** The target of the emailed link: /verify-email?token=… */
export default function VerifyEmailPage() {
  const [params] = useSearchParams()
  const token = params.get('token')?.trim() || null
  const [state, setState] = useState<State>(token ? { status: 'verifying' } : { status: 'failed', message: MISSING_TOKEN })

  // A token works once. React StrictMode runs effects twice in development, and a second
  // request would report "invalid" and overwrite a success, so each token is sent once.
  const sentFor = useRef<string | null>(null)

  useEffect(() => {
    if (!token || sentFor.current === token) return
    sentFor.current = token

    authService
      .verifyEmail(token)
      .then(() => setState({ status: 'verified' }))
      .catch((error: unknown) =>
        setState({
          status: 'failed',
          message: `${toErrorMessage(error)} If you've already verified your email, you can sign in.`,
        }),
      )
  }, [token])

  if (state.status === 'verifying') {
    return (
      <>
        <AuthHeading title="Verifying your email" />
        <Card className="flex items-center gap-3 text-ink-soft">
          <Spinner label="Verifying" />
          Confirming your email address…
        </Card>
      </>
    )
  }

  if (state.status === 'verified') {
    return (
      <>
        <AuthHeading title="Email verified" />
        <Card>
          <CheckCircle2 aria-hidden className="mb-4 size-6 text-accent" />
          <p className="text-ink">Your account is active. You can sign in now.</p>
          <Link to="/login" className={buttonStyles({ size: 'lg', className: 'mt-6 w-full' })}>
            Sign in
          </Link>
        </Card>
      </>
    )
  }

  return (
    <>
      <AuthHeading title="Verification problem" />
      <ErrorState title="We couldn't verify this link" message={state.message} />
      <Link to="/login" className={buttonStyles({ variant: 'secondary', className: 'mt-4 w-full' })}>
        Go to sign in
      </Link>
    </>
  )
}
