import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '@/api/queryKeys'
import { authService } from '@/api/services/auth'

/**
 * The server's email-verification mode, read from GET /auth/config.
 *
 * The backend is the only source of truth (its EMAIL_VERIFICATION_REQUIRED setting), so the frontend can
 * never disagree with it. Nothing else in the app should decide this; use this hook.
 *
 * Until the answer arrives, and if it can't be fetched, verification is assumed to be required: that is the
 * secure default and the original sign-up flow, so a failure here can only fall back to the stricter behaviour.
 */
export function useAuthConfig() {
  const query = useQuery({
    queryKey: queryKeys.authConfig,
    // Deliberately not abortable: one tiny, global answer is shared by the sign-in and sign-up screens, and
    // cancelling it when the first screen unmounts would only make the next one ask again.
    queryFn: () => authService.getConfig(),
    staleTime: Infinity, // changes only when an operator restarts the server with a different setting
  })

  return {
    emailVerificationRequired: query.data?.email_verification_required ?? true,
    /** True only while the first request is in flight. */
    isLoading: query.isPending,
  }
}
