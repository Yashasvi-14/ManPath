import { useEffect, useMemo, useRef, useSyncExternalStore, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { hasSession, subscribeSession } from '@/api/session'
import { authService } from '@/api/services/auth'
import { AuthContext, type AuthContextValue } from '@/features/auth/authContext'

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()

  // The stored session is the single source of truth. This also reacts to
  // sign-in/out in other tabs and to the API client ending an expired session.
  const isAuthenticated = useSyncExternalStore(subscribeSession, hasSession, () => false)

  // Never keep one person's cached data around after their session ends. Only a real signed-in -> signed-out
  // change clears the cache: clearing on first mount would discard requests that signed-out screens (such as
  // the public /auth/config lookup) had just started.
  const wasAuthenticated = useRef(isAuthenticated)
  useEffect(() => {
    if (wasAuthenticated.current && !isAuthenticated) queryClient.clear()
    wasAuthenticated.current = isAuthenticated
  }, [isAuthenticated, queryClient])

  const value = useMemo<AuthContextValue>(
    () => ({
      isAuthenticated,
      login: authService.login,
      loginWithGoogle: authService.loginWithGoogle,
      logout: authService.logout,
    }),
    [isAuthenticated],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
