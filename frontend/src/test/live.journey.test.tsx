/// <reference types="node" />
/**
 * Live end-to-end journey: the real UI (real routes, forms, API client) against a running backend,
 * with no network stubs. It adapts to the server's EMAIL_VERIFICATION_REQUIRED setting (GET /auth/config):
 *
 *   verification required: register -> emailed link -> verify -> sign in -> dashboard (empty)
 *   verification bypassed: register -> signed in automatically -> dashboard (empty), no email involved
 *
 *   then, in both modes: assessment #1 -> result -> dashboard -> assessment #2 -> dashboard (change vs previous)
 *
 * In development the backend prints the verification link to its console instead of sending email, so
 * when verification is required this test needs the path of the file that console output is written to:
 *
 *   MANPATH_TEST_BACKEND_LOG=/path/to/backend.log npm run test:live
 *
 * When verification is bypassed no log is needed; opt in with MANPATH_TEST_JOURNEY=1 instead.
 *
 * It creates a new throwaway user and two assessments each run: use a development database only.
 */
import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { analyticsService } from '@/api/services/analytics'
import { authService } from '@/api/services/auth'
import { chatService } from '@/api/services/chat'
import { predictionService } from '@/api/services/predictions'
import { assessmentService } from '@/api/services/assessments'
import { formatScore } from '@/config/score'
import { featureLabel } from '@/lib/features'
import { formatNumber } from '@/lib/format'
import { renderApp } from '@/test/render'
import type { PredictionRequest } from '@/api/types'

const ENV = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env
const LOG = ENV?.MANPATH_TEST_BACKEND_LOG
const OPTED_IN = Boolean(LOG) || ENV?.MANPATH_TEST_JOURNEY === '1'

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

describe.skipIf(!OPTED_IN)('live journey', () => {
  let journey: { email: string; password: string } | null = null

  beforeAll(() => configure({ asyncUtilTimeout: 10_000 }))
  afterAll(() => {
    configure({ asyncUtilTimeout: 1000 })
    vi.unstubAllGlobals()
  })

  it('takes a new person from sign-up to two real assessments', { timeout: 90_000 }, async () => {
    const email = `journey+${Date.now()}@example.com`
    const password = 'correct-horse-battery'
    journey = { email, password }
    const user = userEvent.setup()

    const { email_verification_required: verificationRequired } = await authService.getConfig()
    const emailedLinks = () => (LOG ? [...readFileSync(LOG, 'utf-8').matchAll(/verify-email\?token=([A-Za-z0-9_-]+)/g)] : [])
    const linksBefore = emailedLinks().length

    // 1. Register through the form.
    renderApp('/register')
    await user.type(await screen.findByLabelText('Full name'), 'Journey Tester')
    await user.type(screen.getByLabelText('Email'), email)
    await user.type(screen.getByLabelText('Password'), password)
    await user.type(screen.getByLabelText('Confirm password'), password)
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    if (verificationRequired) {
      if (!LOG) throw new Error('This server requires email verification: set MANPATH_TEST_BACKEND_LOG to its console log file.')
      expect(await screen.findByRole('heading', { level: 1, name: 'Check your email' })).toBeInTheDocument()

      // 2. Follow the emailed link (read from the backend's console output).
      let token: string | undefined
      await waitFor(() => {
        token = emailedLinks().at(-1)?.[1]
        expect(emailedLinks().length).toBeGreaterThan(linksBefore)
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
    } else {
      // 2./3. Verification is bypassed: the account is active at once and the app signs straight in.
      expect(await screen.findByRole('heading', { name: 'Take your first assessment' })).toBeInTheDocument()
      expect(screen.queryByText('Check your email')).not.toBeInTheDocument()
      if (LOG) await new Promise((resolve) => setTimeout(resolve, 300))
      expect(emailedLinks()).toHaveLength(linksBefore) // and no verification email was generated
    }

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

  it('explores History, Analytics, What-if and the Assistant against real data', { timeout: 120_000 }, async () => {
    if (!journey) throw new Error('The first journey test creates the user this one needs.')
    await authService.login(journey.email, journey.password)
    const list = await assessmentService.list({ limit: 10 })
    const [newest, older] = list.assessments
    expect(list.total).toBe(2)
    if (!newest || !older) throw new Error('Expected two assessments from the first journey.')
    const user = userEvent.setup()

    // History: one row per saved assessment, newest first, scores exactly as stored.
    renderApp('/history')
    const rows = within(await screen.findByRole('list', { name: 'Assessments' })).getAllByRole('listitem')
    expect(rows).toHaveLength(2)
    expect(rows[0]).toHaveTextContent(formatScore(newest.predicted_score))
    expect(rows[1]).toHaveTextContent(formatScore(older.predicted_score))
    expect(rows[1]).toHaveTextContent('First assessment')

    await user.click(within(rows[0] as HTMLElement).getByRole('link'))
    expect(await screen.findByText(`Model version ${newest.model_version}`)).toBeInTheDocument()
    expect(await screen.findByText(formatScore(newest.predicted_score), { selector: 'p' })).toBeInTheDocument()
    expect(screen.getByText('Your answers')).toBeInTheDocument()

    // Analytics: the chart's data table is the API's score history, oldest first.
    cleanup()
    renderApp('/analytics')
    const table = await screen.findByRole('table', { name: /estimated score by assessment date/i })
    const plotted = within(table).getAllByRole('row').slice(1).map((row) => within(row).getAllByRole('cell')[1]?.textContent)
    expect(plotted).toEqual([formatScore(older.predicted_score), formatScore(newest.predicted_score)])
    expect(screen.getByRole('heading', { name: 'Habits' })).toBeInTheDocument()

    // What-if: the hypothetical on screen is the backend's simulation, and nothing is saved.
    cleanup()
    renderApp('/what-if')
    const sleep = await screen.findByLabelText('Sleep')
    await user.clear(sleep)
    await user.type(sleep, '5')
    const panel = await screen.findByRole('complementary', { name: 'Simulation result' })
    const expected = await predictionService.simulate({ ...(newest.input_data as PredictionRequest), Sleep_Hours_Per_Night: 5 })
    await waitFor(() => expect(panel).toHaveTextContent(formatScore(expected.predicted_score)))
    expect(panel).toHaveTextContent(expected.interpretation)
    expect(panel).toHaveTextContent('Not saved')
    expect((await assessmentService.list({ limit: 1 })).total).toBe(2)

    // Assistant: the conversation and message persist, survive a reload, and can be deleted.
    cleanup()
    renderApp('/assistant')
    await user.type(await screen.findByRole('textbox', { name: 'Message to ManPath AI' }), 'How did my last two assessments compare?{Enter}')
    await within(await screen.findByRole('log', { name: 'Messages' })).findAllByText('How did my last two assessments compare?') // a reply may quote it too
    // Either the model answered, or (no API key / upstream failure) the app reports it; both are legitimate.
    await waitFor(() => expect(screen.queryByText(/ManPath AI is replying/)).not.toBeInTheDocument())

    const [conversation] = await chatService.listConversations()
    expect(conversation).toBeDefined()
    const saved = await chatService.listMessages(conversation?.id ?? '')
    expect(saved[0]).toMatchObject({ role: 'user', content: 'How did my last two assessments compare?' })

    cleanup()
    renderApp(`/assistant/${conversation?.id}`)
    expect((await within(await screen.findByRole('log', { name: 'Messages' })).findAllByText('How did my last two assessments compare?')).length).toBeGreaterThan(0)

    await user.click(screen.getAllByRole('button', { name: /delete conversation from/i })[0] as HTMLElement)
    await user.click(within(screen.getByRole('group', { name: 'Confirm delete' })).getByRole('button', { name: 'Delete' }))
    await waitFor(async () => expect(await chatService.listConversations()).toEqual([]))
  })
})
