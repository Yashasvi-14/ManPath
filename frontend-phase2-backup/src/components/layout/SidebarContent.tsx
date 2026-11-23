import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { LogOut, Plus } from 'lucide-react'
import { NAV_ITEMS } from '@/components/layout/nav'
import { Button } from '@/components/ui/Button'
import { buttonStyles } from '@/components/ui/buttonStyles'
import { Logo } from '@/components/ui/Logo'
import { useAuth } from '@/features/auth/useAuth'
import { cn } from '@/lib/cn'

/** Shared by the desktop sidebar and the mobile drawer. */
export function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { logout } = useAuth()
  const [signingOut, setSigningOut] = useState(false)

  async function handleSignOut() {
    setSigningOut(true)
    await logout() // ends the session; the route guard then redirects to /login
  }

  return (
    <div className="flex h-full flex-col gap-6 p-4">
      <Link to="/dashboard" onClick={onNavigate} className="rounded-control px-2 py-1" aria-label="ManPath home">
        <Logo />
      </Link>

      <Link
        to="/assessment"
        onClick={onNavigate}
        className={buttonStyles({ variant: 'primary', size: 'md', className: 'w-full' })}
      >
        <Plus aria-hidden className="size-4" />
        New assessment
      </Link>

      <nav aria-label="Main" className="flex flex-col gap-0.5">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'flex h-11 items-center gap-3 rounded-control px-3 text-sm font-medium transition-colors sm:h-9',
                isActive
                  ? 'bg-accent-soft text-accent-ink'
                  : 'text-ink-soft hover:bg-sunken hover:text-ink',
              )
            }
          >
            <Icon aria-hidden className="size-4" />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="mt-auto border-t border-line pt-4">
        <Button
          variant="ghost"
          size="md"
          className="w-full justify-start"
          onClick={handleSignOut}
          loading={signingOut}
        >
          {signingOut ? null : <LogOut aria-hidden className="size-4" />}
          Sign out
        </Button>
      </div>
    </div>
  )
}
