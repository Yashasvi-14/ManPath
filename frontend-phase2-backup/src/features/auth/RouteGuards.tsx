import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '@/features/auth/useAuth'

export interface LocationState {
  from?: string
}

/** Signed-out visitors are sent to /login and returned to where they were headed. */
export function ProtectedRoute() {
  const { isAuthenticated } = useAuth()
  const location = useLocation()

  if (!isAuthenticated) {
    const from = `${location.pathname}${location.search}${location.hash}`
    return <Navigate to="/login" replace state={{ from } satisfies LocationState} />
  }
  return <Outlet />
}

/** Signed-in users have no reason to see the login or register screens. */
export function PublicOnlyRoute() {
  const { isAuthenticated } = useAuth()
  const location = useLocation()

  if (isAuthenticated) {
    const state = location.state as LocationState | null
    return <Navigate to={state?.from ?? '/dashboard'} replace />
  }
  return <Outlet />
}
