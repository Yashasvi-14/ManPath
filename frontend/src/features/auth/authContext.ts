import { createContext } from 'react'

export interface AuthContextValue {
  /** True while a session (token pair) is stored. The backend has no "who am I" endpoint. */
  isAuthenticated: boolean
  login: (email: string, password: string) => Promise<void>
  loginWithGoogle: (idToken: string) => Promise<void>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)
