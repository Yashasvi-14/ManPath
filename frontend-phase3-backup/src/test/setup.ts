import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'
import { clearSession } from '@/api/session'

afterEach(() => {
  cleanup()
  window.localStorage.clear()
  clearSession() // also resets the in-memory session notice
})

// jsdom does not implement scrolling.
window.scrollTo = () => {}

// Recharts measures its container with ResizeObserver, which jsdom lacks.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}
