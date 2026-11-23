/** The slice of Google Identity Services that ManPath uses. */
interface CredentialResponse {
  credential: string
}

interface GoogleIdentity {
  accounts: {
    id: {
      initialize: (config: { client_id: string; callback: (response: CredentialResponse) => void }) => void
      renderButton: (parent: HTMLElement, options: Record<string, string | number>) => void
    }
  }
}

declare global {
  interface Window {
    google?: GoogleIdentity
  }
}

const SCRIPT_SRC = 'https://accounts.google.com/gsi/client'
let loading: Promise<GoogleIdentity> | null = null

/** Loads Google's sign-in script once. Rejects if it is blocked or offline. */
export function loadGoogleIdentity(): Promise<GoogleIdentity> {
  if (window.google) return Promise.resolve(window.google)
  if (loading) return loading

  loading = new Promise<GoogleIdentity>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = SCRIPT_SRC
    script.async = true
    script.onload = () => (window.google ? resolve(window.google) : reject(new Error('Google script did not initialise.')))
    script.onerror = () => {
      loading = null // allow a retry on the next mount
      script.remove()
      reject(new Error('Google script failed to load.'))
    }
    document.head.append(script)
  })
  return loading
}
