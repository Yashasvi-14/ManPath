import { api } from '@/api/client'
import { clearSession, getSession, setSession } from '@/api/session'
import type { AuthConfigResponse, MessageResponse, RegisterRequest, TokenResponse } from '@/api/types'

function storeTokens(tokens: TokenResponse): void {
  setSession({ accessToken: tokens.access_token, refreshToken: tokens.refresh_token })
}

export const authService = {
  /** Public: tells the sign-up and sign-in screens how the server treats email verification. */
  getConfig: (signal?: AbortSignal) => api.get<AuthConfigResponse>('/auth/config', { auth: false, signal }),

  /** Always resolves with a generic message; the backend never reveals whether an email exists. */
  register: (body: RegisterRequest) =>
    api.post<MessageResponse>('/auth/register', body, { auth: false }),

  verifyEmail: (token: string) =>
    api.post<MessageResponse>('/auth/verify-email', { token }, { auth: false }),

  async login(email: string, password: string): Promise<void> {
    const tokens = await api.post<TokenResponse>('/auth/login', { email, password }, { auth: false })
    storeTokens(tokens)
  },

  async loginWithGoogle(idToken: string): Promise<void> {
    const tokens = await api.post<TokenResponse>('/auth/google', { id_token: idToken }, { auth: false })
    storeTokens(tokens)
  },

  /** Revokes the refresh token on the server (best effort) and always ends the local session. */
  async logout(): Promise<void> {
    const session = getSession()
    try {
      if (session) {
        await api.post('/auth/logout', { refresh_token: session.refreshToken }, { auth: false })
      }
    } catch {
      /* The local session ends regardless of whether the server was reachable. */
    } finally {
      clearSession()
    }
  },
}
