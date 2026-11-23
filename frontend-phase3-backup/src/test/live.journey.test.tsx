/// <reference types="node" />
/**
 * Live end-to-end journey: the real UI (real routes, forms, API client) against a running backend,
 * with no network stubs.
 *
 *   register -> emailed verification link -> verify -> sign in -> dashboard (empty)
 *   -> assessment #1 -> result -> dashboard -> assessment #2 -> dashboard (change vs previous)
 *
 * In development the backend prints the verification link to its console instead of sending email,
 * so this test needs the path of the file that console output is written to:
 *
 *   MANPATH_TEST_BACKEND_LOG=/path/to/backend.log npm run test:live
 *
 * It creates a new throwaway user and two assessments each run: use a development database only.
 */
import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { analyticsService } from '@/api/services/analytics'
import { assessmentService } from '@/api/services/assessments'
import { formatScore } from '@/config/score'
import { featureLabel } from '@/lib/features'
import { formatNumber } from '@/lib/format'
import { renderApp } from '@/test/render'

const LOG = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.MANPATH_TEST_BACKEND_LOG

type User = ReturnType<typeof userEvent.setup>

async function fillAssessment(user: User, v: { usage: string; sleep: string; stress: string; unlocks: string }) {
  await user.type(await screen.findByLabelText('Age'), '21')
  await user.click(screen.getByRole('radio', { name: 'Male' }))
  await user.click(screen.getByRole('radio', { name: 'Graduate' }))
  await user.selectOptions(screen.getByLabelText('Country'), 'Canada')
  await user.click(screen.getByRole('button', { name: 'Continue' }))

  await user.type(await screen.findByLabelText('Study time'), '5')
  await user.type(screen.getByLabelText('Social media time'), v.usage)
  await user.type(screen.getByLabelText('Phone unlocks'), v.unlocks)
  await user.selectOptions(screen.getByLabelText('Most used platform'), 'TikTok')
  await user.click(screen.getByRole('radio', { name: 'Networking' }))
  await user.click(screen.getByRole('button', { name: 'Continue' }))

  await user.type(await screen.findByLabelText('Sleep'), v.sleep)
  await user.type(screen.getByLabelText('Physical activity'), '1.5')
  await user.click(screen.getByRole('radio', { name: v.stress }))
  await user.click(screen.getByRole('button', { name: 'Review answers' }))

  await screen.findByRole('heading', { level: 2, name: 'Review your answers' })
  await user.click(screen.getByRole('button', { name: 'Get my estimate' }))
}

describe.skipIf(!LOG)('live journey', () => {
  beforeAll(() => configure({ asyncUtilTimeout: 10_000 }))
  afterAll(() => {
    configure({ asyncUtilTimeout: 1000 })
    vi.unstubAllGlobals()
  })

  it('takes a new person from sign-up to two real assessments', { timeout: 90_000 }, async () => {
    const email = `journey+${Date.now()}@example.com`
    const password = 'correct-horse-battery'
    const user = userEvent.setup()

    // 1. Register through the form.
    renderApp('/register')
    await user.type(await screen.findByLabelText('Full name'), 'Journey Tester')
    await user.type(screen.getByLabelText('Email'), email)
    await user.type(screen.getByLabelText('Password'), password)
    await user.type(screen.getByLabelText('Confirm password'), password)
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Check your email' })).toBeInTheDocument()

    // 2. Follow the emailed link (read from the backend's console output).
    let token: string | undefined
    await waitFor(() => {
      const matches = [...readFileSync(LOG ?? '', 'utf-8').matchAll(/verify-email\?token=([A-Za-z0-9_-]+)/g)]
      token = matches.at(-1)?.[1]
      expect(token).toBeTruthy()
    })
    cleanup() // the emailed link opens a fresh page load
    renderApp(`/verify-email?token=${token}`)
    expect(await screen.findByRole('heading', { level: 1, name: 'Email verified' })).toBeInTheDocument()

    // 3. Sign in.
    await user.click(screen.getByRole('link', { name: 'Sign in' }))
    await user.type(await screen.findByLabelText('Email'), email)
    await user.type(screen.getByLabelText('Password'), password)
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    // 4. A brand-new account sees an honest empty dashboard.
    expect(await screen.findByRole('heading', { name: 'Take your first assessment' })).toBeInTheDocument()
    expect(screen.queryByText('Estimated score')).not.toBeInTheDocument()

    // 5. First assessment.
    await user.click(screen.getByRole('link', { name: 'Start your first assessment' }))
    await fillAssessment(user, { usage: '6', sleep: '6', stress: 'High', unlocks: '90' })

    expect(await screen.findByText('Just completed')).toBeInTheDocument()
    const first = (await assessmentService.list({ limit: 1 })).assessments[0]
    expect(first).toBeDefined()
    // The score on screen is the score the backend stored.
    expect(await screen.findByText(formatScore(first?.predicted_score ?? NaN), { selector: 'p' })).toBeInTheDocument()
    // The top factor on screen is the backend's top factor.
    const topFactor = first?.explanation?.feature_contributions[0]?.feature ?? ''
    expect(within(screen.getAllByRole('list')[0] as HTMLElement).getAllByRole('listitem')[0]).toHaveTextContent(featureLabel(topFactor))

    // 6. Dashboard now reflects it.
    await user.click(screen.getByRole('link', { name: 'Back to dashboard' }))
    expect(await screen.findByText('Estimated score')).toBeInTheDocument()
    expect(screen.getByText('Assessments').nextElementSibling).toHaveTextContent('1')
    expect(screen.queryByText(/from your previous assessment/)).not.toBeInTheDocument()

    // 7. Second assessment with different habits.
    await user.click(within(screen.getByRole('main')).getByRole('link', { name: 'New assessment' }))
    await fillAssessment(user, { usage: '2', sleep: '8', stress: 'Low', unlocks: '30' })
    expect(await screen.findByText('Just completed')).toBeInTheDocument()

    // 8. The dashboard reports the real change against the previous assessment.
    await user.click(screen.getByRole('link', { name: 'Back to dashboard' }))
    await waitFor(() => expect(screen.getByText('Assessments').nextElementSibling).toHaveTextContent('2'))
    const overview = await analyticsService.overview()
    const difference = overview.summary.score_difference
    expect(difference).not.toBeNull()
    const expected = new RegExp(`${(difference ?? 0) > 0 ? 'Up' : 'Down'} ${formatNumber(Math.abs(difference ?? 0), 2)} from your previous assessment`)
    expect(await screen.findByText(expected)).toBeInTheDocument()
    expect(screen.getByText(/what changed/i)).toBeInTheDocument()
    // Habit rows carry a real change since the first assessment (usage went 6 -> 2).
    expect(screen.getByText('Social media time').nextElementSibling).toHaveTextContent('\u22124 h since last time')
  })
})
