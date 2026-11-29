import { useState } from 'react'
import { Link } from 'react-router-dom'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { ApiError, toErrorMessage } from '@/api/errors'
import { peekSessionNotice } from '@/api/session'
import { AuthHeading } from '@/components/layout/AuthHeading'
import { Button } from '@/components/ui/Button'
import { Callout } from '@/components/ui/Callout'
import { Card } from '@/components/ui/Card'
import { Field } from '@/components/ui/Field'
import { Input } from '@/components/ui/Input'
import { PasswordInput } from '@/components/ui/PasswordInput'
import { GoogleAuthButton, isGoogleSignInEnabled } from '@/features/auth/GoogleAuthButton'
import { OrDivider } from '@/features/auth/OrDivider'
import { useAuth } from '@/features/auth/useAuth'
import { useAuthConfig } from '@/features/auth/useAuthConfig'

const schema = z.object({
  email: z.string().trim().min(1, 'Enter your email address.').pipe(z.email('Enter a valid email address, like name@example.com.')),
  password: z.string().min(1, 'Enter your password.'),
})
type Values = z.input<typeof schema>

// The backend answers 401 for an unknown email, a wrong password AND an unverified email
// (deliberately, so it never reveals which accounts exist). The message has to cover all three.
const INVALID_CREDENTIALS_VERIFIED =
  "That email and password don't match, or the email address hasn't been verified yet. Check your inbox for the verification link."
// When the server doesn't require verification, an unverified account can't be the reason.
const INVALID_CREDENTIALS = "That email and password don't match."

export default function LoginPage() {
  const { login } = useAuth()
  const { emailVerificationRequired } = useAuthConfig()
  const [formError, setFormError] = useState<string | null>(null)
  const sessionEnded = peekSessionNotice() === 'expired'

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } })

  const onSubmit = handleSubmit(async ({ email, password }) => {
    setFormError(null)
    try {
      // Success flips the session; the route guard then moves the person to where they were headed.
      await login(email, password)
    } catch (error) {
      setFormError(
        error instanceof ApiError && error.status === 401
          ? emailVerificationRequired
            ? INVALID_CREDENTIALS_VERIFIED
            : INVALID_CREDENTIALS
          : toErrorMessage(error),
      )
    }
  })

  return (
    <>
      <AuthHeading title="Sign in">Welcome back. Pick up where you left off.</AuthHeading>

      <Card>
        {sessionEnded ? (
          <Callout className="mb-5">Your session has ended. Sign in again to continue.</Callout>
        ) : null}

        <form noValidate onSubmit={onSubmit} className="space-y-5">
          <Field label="Email" error={errors.email?.message}>
            {(control) => <Input {...control} {...register('email')} type="email" autoComplete="email" inputMode="email" autoFocus />}
          </Field>
          <Field label="Password" error={errors.password?.message}>
            {(control) => <PasswordInput {...control} {...register('password')} autoComplete="current-password" />}
          </Field>

          {formError ? <Callout tone="danger">{formError}</Callout> : null}

          <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
            Sign in
          </Button>
        </form>

        {isGoogleSignInEnabled ? (
          <>
            <OrDivider />
            <GoogleAuthButton onError={setFormError} />
          </>
        ) : null}
      </Card>

      <p className="mt-6 text-center text-ink-soft">
        New to ManPath?{' '}
        <Link to="/register" className="font-medium text-accent-ink underline-offset-4 hover:underline">
          Create an account
        </Link>
      </p>
    </>
  )
}
