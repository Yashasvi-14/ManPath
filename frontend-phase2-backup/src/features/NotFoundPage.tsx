import { Link } from 'react-router-dom'
import { buttonStyles } from '@/components/ui/buttonStyles'
import { Logo } from '@/components/ui/Logo'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

export default function NotFoundPage() {
  useDocumentTitle('Page not found')
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 px-4 text-center">
      <Logo />
      <div>
        <h1 className="text-title text-ink">We can't find that page</h1>
        <p className="mt-1.5 text-ink-soft">The link may be out of date, or the address mistyped.</p>
      </div>
      <Link to="/dashboard" className={buttonStyles({ variant: 'primary' })}>
        Go to dashboard
      </Link>
    </div>
  )
}
