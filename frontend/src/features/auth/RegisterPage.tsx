import { useState } from 'react'
import { Link } from 'react-router-dom'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { MailCheck } from 'lucide-react'
import { z } from 'zod'
import { ApiError, toErrorMessage } from '@/api/errors'
import { authService } from '@/api/services/auth'
import { AuthHeading } from '@/components/layout/AuthHeading'
import { buttonStyles } from '@/components/ui/buttonStyles'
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

/** Limits from the backend's RegisterRequest: name 2–150, password 12–128 characters. */
const schema = z
  .object({
    full_name: z
      .string()
      .trim()
      .min(2, 'Enter your name (at least 2 characters).')
      .max(150, 'Names can be up to 150 characters.'),
    email: z.string().trim().min(1, 'Enter your email address.').pipe(z.email('Enter a valid email address, like name@example.com.')),
    password: z
      .string()
      .min(12, 'Use at least 12 characters.')
      .max(128, 'Passwords can be up to 128 characters.'),
    confirm: z.string().min(1, 'Re-enter your password.'),
  })
  .refine((values) => values.password === values.confirm, {
    path: ['confirm'],
    message: "Those passwords don't match.",
  })
type Values = z.input<typeof schema>

export default function RegisterPage() {
  const { login } = useAuth()
  const { emailVerificationRequired, isLoading: configLoading } = useAuthConfig()
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { full_name: '', email: '', password: '', confirm: '' },
  })

  const onSubmit = handleSubmit(async ({ full_name, email, password }) => {
    setFormError(null)
    try {
      await authService.register({ full_name, email, password })

      if (emailVerificationRequired) {
        setRegisteredEmail(email)
        return
      }

      // The server activates accounts immediately, so sign straight in; the route guard then opens the dashboard.
      // If that fails the registration may not have created an account (the server answers the same either way
      // for an email that is already taken), so the message doesn't claim one exists.
      try {
        await login(email, password)
      } catch (signInError) {
        setFormError(
          signInError instanceof ApiError && signInError.status === 401
            ? "We couldn't sign you in automatically. If you already have an account with this email, sign in instead."
            : toErrorMessage(signInError),
        )
      }
    } catch (error) {
      if (error instanceof ApiError && error.status === 422) {
        let mapped = false
        for (const [field, message] of Object.entries(error.fieldErrors)) {
          if (field === 'full_name' || field === 'email' || field === 'password') {
            setError(field, { message })
            mapped = true
          }
        }
        if (mapped) return
      }
      setFormError(toErrorMessage(error))
    }
  })

  if (registeredEmail) {
    return (
      <>
        <AuthHeading title="Check your email" />
        <Card>
          <MailCheck aria-hidden className="mb-4 size-6 text-accent" />
          <p className="text-ink">
            If we can register <strong className="font-medium">{registeredEmail}</strong>, we've sent a
            verification link to it.
          </p>
          <p className="mt-3 text-ink-soft">
            Open the link to activate your account, then sign in. The link works once and expires after 30
            minutes. If nothing arrives, check your spam folder.
          </p>
          <Link to="/login" className={buttonStyles({ variant: 'secondary', className: 'mt-6 w-full' })}>
            Go to sign in
          </Link>
        </Card>
      </>
    )
  }

  return (
    <>
      <AuthHeading title="Create your account">Track your estimates and see how your habits relate to them.</AuthHeading>

      <Card>
        <form noValidate onSubmit={onSubmit} className="space-y-5">
          <Field label="Full name" error={errors.full_name?.message}>
            {(control) => <Input {...control} {...register('full_name')} autoComplete="name" autoFocus />}
          </Field>
          <Field label="Email" error={errors.email?.message}>
            {(control) => <Input {...control} {...register('email')} type="email" autoComplete="email" inputMode="email" />}
          </Field>
          <Field label="Password" hint="At least 12 characters." error={errors.password?.message}>
            {(control) => <PasswordInput {...control} {...register('password')} autoComplete="new-password" />}
          </Field>
          <Field label="Confirm password" error={errors.confirm?.message}>
            {(control) => <PasswordInput {...control} {...register('confirm')} autoComplete="new-password" />}
          </Field>

          {formError ? <Callout tone="danger">{formError}</Callout> : null}

          <Button type="submit" size="lg" className="w-full" loading={isSubmitting || configLoading}>
            Create account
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
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-accent-ink underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
    </>
  )
}
