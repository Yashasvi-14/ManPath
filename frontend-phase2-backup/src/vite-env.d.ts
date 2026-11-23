/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string
  readonly VITE_GOOGLE_CLIENT_ID?: string
  readonly VITE_SCORE_SCALE_MIN?: string
  readonly VITE_SCORE_SCALE_MAX?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
