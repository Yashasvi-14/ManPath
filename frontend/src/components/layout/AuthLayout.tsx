import { Suspense } from 'react'
import { Outlet } from 'react-router-dom'
import { Disclaimer } from '@/components/feedback/Disclaimer'
import { PageSkeleton } from '@/components/feedback/PageSkeleton'
import { Logo } from '@/components/ui/Logo'

export function AuthLayout() {
  return (
    <div className="flex min-h-dvh flex-col items-center px-4 py-10 sm:py-16">
      <Logo />
      <main className="mt-8 w-full max-w-md">
        <Suspense fallback={<PageSkeleton />}>
          <Outlet />
        </Suspense>
      </main>
      <Disclaimer compact className="mt-6 w-full max-w-md" />
    </div>
  )
}
