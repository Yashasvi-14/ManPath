/**
 * Live integration tests: the real API client against a running ManPath backend.
 *
 * Skipped unless credentials for an EXISTING, VERIFIED test account are given:
 *
 *   MANPATH_TEST_EMAIL=you@example.com MANPATH_TEST_PASSWORD=... npm run test:live
 *
 * The API base URL comes from VITE_API_BASE_URL (default http://127.0.0.1:8000).
 * Use a throwaway account on a development database: these tests SAVE real
 * assessments and a chat conversation for that account (the conversation is
 * deleted at the end), and the last tests deliberately revoke the session.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { env } from '@/config/env'
import { ApiError } from '@/api/errors'
import { analyticsService } from '@/api/services/analytics'
import { assessmentService } from '@/api/services/assessments'
import { authService } from '@/api/services/auth'
import { chatService } from '@/api/services/chat'
import { predictionService } from '@/api/services/predictions'
import { clearSession, getSession, setSession, type Session } from '@/api/session'
import type { PredictionRequest } from '@/api/types'
import { CATEGORICAL_FEATURES, HABIT_FEATURES } from '@/api/types'
import { assessmentSchema, type AssessmentFormValues } from '@/features/assessment/schema'
import { humanizeInsight } from '@/lib/features'
import { makeJwt } from '@/test/helpers'

const processEnv = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env
const EMAIL = processEnv?.MANPATH_TEST_EMAIL
const PASSWORD = processEnv?.MANPATH_TEST_PASSWORD

const REQUEST: PredictionRequest = {
  Study_Hours: 4,
  Age: 20,
  Avg_Daily_Usage_Hours: 4,
  Daily_Unlocks: 60,
  Physical_Activity_Hours: 1,
  Sleep_Hours_Per_Night: 7,
  Stress_Level: 'Medium',
  Gender: 'Female',
  Academic_Level: 'Undergraduate',
  Most_Used_Platform: 'Instagram',
  Purpose_Of_Use: 'Entertainment',
  Country: 'India',
}

const realFetch = globalThis.fetch
const refreshCalls = () =>
  vi.mocked(globalThis.fetch).mock.calls.filter(([url]) => String(url).endsWith('/auth/refresh')).length

function expireAccessToken(): void {
  const session = getSession()
  if (!session) throw new Error('No session to expire.')
  setSession({ accessToken: makeJwt(-60), refreshToken: session.refreshToken })
}

async function rawRefresh(refreshToken: string): Promise<number> {
  const response = await realFetch(`${env.apiBaseUrl}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token: refreshToken }),
  })
  return response.status
}

describe.skipIf(!EMAIL || !PASSWORD)(`live API at ${env.apiBaseUrl}`, () => {
  beforeAll(async () => {
    vi.stubGlobal('fetch', vi.fn(realFetch))
    await authService.login(EMAIL ?? '', PASSWORD ?? '')
  })

  // The global test setup empties localStorage after every test; carry the
  // (possibly rotated) session across tests so the suite behaves like one browser tab.
  let carried: Session | null = null
  beforeEach(() => {
    if (carried) setSession(carried)
  })
  afterEach(() => {
    carried = getSession()
  })

  afterAll(() => {
    vi.unstubAllGlobals()
    clearSession()
  })

  it('reports the email-verification mode without authentication (GET /auth/config)', async () => {
    const config = await authService.getConfig()
    expect(typeof config.email_verification_required).toBe('boolean')
  })

  it('stores a token pair on sign-in', () => {
    const session = getSession()
    expect(session?.accessToken.split('.')).toHaveLength(3)
    expect(session?.refreshToken).toBeTruthy()
  })

  it('returns the analytics overview in the documented shape', async () => {
    const overview = await analyticsService.overview()
    expect(overview.summary).toHaveProperty('total_assessments')
    expect(Array.isArray(overview.score_history)).toBe(true)
    expect(Array.isArray(overview.habit_trends)).toBe(true)
    expect(Array.isArray(overview.categorical_trends)).toBe(true)
    expect(Array.isArray(overview.insights)).toBe(true)
  })

  it('predicts with one contribution per input feature that sums to predicted − baseline', async () => {
    const result = await predictionService.predict(REQUEST)

    expect(typeof result.predicted_score).toBe('number')
    expect(result.feature_contributions).toHaveLength(12)
    expect(result.feature_contributions.map((c) => c.feature)).toContain('Grouped_country')

    const sum = result.feature_contributions.reduce((total, c) => total + c.contribution, 0)
    expect(sum).toBeCloseTo(result.predicted_score - result.baseline_score, 2)

    const magnitudes = result.feature_contributions.map((c) => Math.abs(c.contribution))
    expect(magnitudes).toEqual([...magnitudes].sort((a, b) => b - a))
  })

  it('accepts exactly what the assessment form produces', async () => {
    const typed: AssessmentFormValues = {
      Age: '22', Gender: 'Male', Academic_Level: 'Graduate', Country: 'Other',
      Study_Hours: '5,5', Avg_Daily_Usage_Hours: '3.5', Daily_Unlocks: '45',
      Most_Used_Platform: 'YouTube', Purpose_Of_Use: 'Education',
      Sleep_Hours_Per_Night: '7.5', Physical_Activity_Hours: '0', Stress_Level: 'Very High',
    }
    const result = await predictionService.predict(assessmentSchema.parse(typed))
    expect(result.feature_contributions).toHaveLength(12)
  })

  it('keeps the analytics conventions the dashboard relies on', async () => {
    const overview = await analyticsService.overview()
    const newest = (await assessmentService.list({ limit: 1 })).assessments[0]

    const chronological = (dates: string[]) => {
      const times = dates.map((d) => Date.parse(d))
      expect(times).toEqual([...times].sort((a, b) => a - b))
    }
    chronological(overview.score_history.map((p) => p.date)) // oldest first
    overview.habit_trends.forEach((trend) => chronological(trend.history.map((p) => p.date)))

    const { latest_score, previous_score, score_difference } = overview.summary
    expect(latest_score).toBe(overview.score_history.at(-1)?.score)
    expect(latest_score).toBeCloseTo(newest?.predicted_score ?? NaN, 6)
    if (previous_score !== null) expect(score_difference).toBeCloseTo((latest_score ?? 0) - previous_score, 3) // latest minus previous
    expect(overview.latest_explanation?.baseline_score).toBeCloseTo(newest?.explanation?.baseline_score ?? NaN, 6)

    // Insight text must not leak raw feature keys once humanised.
    overview.insights.forEach((insight) => expect(humanizeInsight(insight)).not.toMatch(/[A-Za-z]+_[A-Za-z_]+/))
  })

  it('lists assessments newest first and returns full detail with an explanation', async () => {
    await predictionService.predict({ ...REQUEST, Sleep_Hours_Per_Night: 5 })
    const list = await assessmentService.list({ limit: 10 })

    expect(list.total).toBeGreaterThanOrEqual(2)
    const dates = list.assessments.map((a) => Date.parse(a.created_at))
    expect(dates).toEqual([...dates].sort((a, b) => b - a)) // newest first

    const first = list.assessments[0]
    expect(first).toBeDefined()
    const detail = await assessmentService.get(first?.id ?? '')
    expect(detail.explanation?.feature_contributions).toHaveLength(12)
    expect(Object.keys(detail.input_data).sort()).toEqual(Object.keys(REQUEST).sort())
  })

  it('paginates with skip and limit', async () => {
    const page = await assessmentService.list({ skip: 1, limit: 1 })
    expect(page.assessments).toHaveLength(1)
    expect(page.skip).toBe(1)
    expect(page.limit).toBe(1)
  })

  it('simulates without saving, and the difference is against the model baseline', async () => {
    const before = (await assessmentService.list({ limit: 1 })).total
    const simulation = await predictionService.simulate({ ...REQUEST, Avg_Daily_Usage_Hours: 1 })
    const after = (await assessmentService.list({ limit: 1 })).total

    expect(simulation.hypothetical).toBe(true)
    expect(simulation.score_difference).toBeCloseTo(simulation.predicted_score - simulation.baseline_score, 2)
    expect(simulation).not.toHaveProperty('feature_contributions')
    expect(after).toBe(before)
  })

  it('reports field-level validation errors', async () => {
    const error = (await predictionService.predict({ ...REQUEST, Age: 0 }).catch((e: unknown) => e)) as ApiError
    expect(error).toBeInstanceOf(ApiError)
    expect(error.status).toBe(422)
    expect(error.fieldErrors).toHaveProperty('Age')
  })

  it('paginates so that the look-ahead row of one page is the first row of the next (History)', async () => {
    const firstPage = await assessmentService.list({ skip: 0, limit: 11 })
    if (firstPage.total < 11) return // needs at least 11 assessments; earlier tests create several, older runs more
    const secondPage = await assessmentService.list({ skip: 10, limit: 11 })
    expect(firstPage.assessments).toHaveLength(11)
    expect(firstPage.assessments[10]?.id).toBe(secondPage.assessments[0]?.id)
    expect(secondPage.skip).toBe(10)
  })

  it('returns an empty page, not an error, when asked for a page past the end', async () => {
    const { total } = await assessmentService.list({ limit: 1 })
    const beyond = await assessmentService.list({ skip: total + 50, limit: 10 })
    expect(beyond.assessments).toEqual([])
    expect(beyond.total).toBe(total)
  })

  it('answers 404 for an unknown assessment and 422 for a malformed id (Assessment detail)', async () => {
    const unknown = (await assessmentService.get('00000000-0000-4000-8000-000000000000').catch((e: unknown) => e)) as ApiError
    expect(unknown.status).toBe(404)
    const malformed = (await assessmentService.get('not-a-uuid').catch((e: unknown) => e)) as ApiError
    expect(malformed.status).toBe(422)
  })

  it('simulates unchanged answers to exactly the saved score, and a change to a different one (What-if)', async () => {
    const latest = (await assessmentService.list({ limit: 1 })).assessments[0]
    const input = latest?.input_data as PredictionRequest
    const same = await predictionService.simulate(input)
    // /predict and /predict/simulate round to 4 decimals; the saved assessment keeps the full float.
    expect(same.predicted_score).toBeCloseTo(latest?.predicted_score ?? NaN, 3)
    expect(same.baseline_score).toBeCloseTo(latest?.explanation?.baseline_score ?? NaN, 6)

    const changed = await predictionService.simulate({ ...input, Sleep_Hours_Per_Night: input.Sleep_Hours_Per_Night >= 8 ? 4 : 9 })
    expect(changed.predicted_score).not.toBeCloseTo(same.predicted_score, 3)
    expect(changed.score_difference).toBeCloseTo(changed.predicted_score - changed.baseline_score, 3)
    expect(changed.interpretation.length).toBeGreaterThan(0)
  })

  it('reports exactly the habit and categorical features the Analytics page lays out', async () => {
    const overview = await analyticsService.overview()
    expect(overview.habit_trends.map((t) => t.feature).sort()).toEqual([...HABIT_FEATURES].sort())
    expect(overview.categorical_trends.map((t) => t.feature).sort()).toEqual([...CATEGORICAL_FEATURES].sort())
    for (const trend of overview.categorical_trends) {
      const total = trend.distribution.reduce((sum, row) => sum + row.percentage, 0)
      expect(total).toBeGreaterThan(99.5)
      expect(total).toBeLessThan(100.5)
      expect(trend.distribution.reduce((sum, row) => sum + row.count, 0)).toBe(overview.summary.total_assessments)
    }
  })

  it('renews an expired access token before the request and rotates the refresh token', async () => {
    const before = getSession()
    expireAccessToken()
    const calls = refreshCalls()

    await analyticsService.overview()

    expect(refreshCalls()).toBe(calls + 1)
    expect(getSession()?.refreshToken).not.toBe(before?.refreshToken)
  })

  it('survives a burst of parallel requests on an expired token with exactly one refresh', async () => {
    expireAccessToken()
    const calls = refreshCalls()

    const results = await Promise.all([
      analyticsService.overview(),
      assessmentService.list(),
      chatService.listConversations(),
      analyticsService.overview(),
      assessmentService.list({ limit: 1 }),
    ])

    expect(results).toHaveLength(5)
    expect(refreshCalls()).toBe(calls + 1)
    // The session was not revoked by token reuse: it is still usable.
    await expect(analyticsService.overview()).resolves.toBeDefined()
  })

  it('chat: saves the user message even when the assistant is unavailable, then deletes cleanly', async () => {
    const conversation = await chatService.createConversation()
    expect(conversation.title).toBeTruthy()

    const outcome = await chatService
      .sendMessage(conversation.id, 'How did my last assessment compare to the baseline?')
      .catch((e: unknown) => e)

    if (outcome instanceof ApiError) {
      expect(outcome.status).toBe(503) // no Gemini key / upstream failure
    } else {
      expect(outcome).toMatchObject({ role: 'assistant' })
    }

    const messages = await chatService.listMessages(conversation.id)
    expect(messages.some((m) => m.role === 'user')).toBe(true)

    await expect(chatService.deleteConversation(conversation.id)).resolves.toBeUndefined()
    const remaining = await chatService.listConversations()
    expect(remaining.some((c) => c.id === conversation.id)).toBe(false)
  })

  it('chat: orders conversations by recent activity and messages oldest-first, and enforces the message limits (Assistant)', async () => {
    const first = await chatService.createConversation()
    const second = await chatService.createConversation()
    await chatService.sendMessage(first.id, 'Ping one').catch(() => undefined) // success or 503: the message is saved either way
    await chatService.sendMessage(first.id, 'Ping two').catch(() => undefined)

    const list = await chatService.listConversations()
    const ids = list.map((c) => c.id)
    expect(ids.indexOf(first.id)).toBeLessThan(ids.indexOf(second.id)) // `first` was active more recently
    const updated = list.map((c) => Date.parse(c.updated_at))
    expect(updated).toEqual([...updated].sort((a, b) => b - a))

    const messages = await chatService.listMessages(first.id)
    const times = messages.map((m) => Date.parse(m.created_at))
    expect(times).toEqual([...times].sort((a, b) => a - b))
    expect(messages.filter((m) => m.role === 'user').map((m) => m.content)).toEqual(['Ping one', 'Ping two'])

    const tooLong = (await chatService.sendMessage(first.id, 'x'.repeat(10001)).catch((e: unknown) => e)) as ApiError
    expect(tooLong.status).toBe(422)
    const blank = (await chatService.sendMessage(first.id, '   ').catch((e: unknown) => e)) as ApiError
    expect(blank.status).toBe(422)

    await chatService.deleteConversation(first.id)
    await chatService.deleteConversation(second.id)
    const gone = (await chatService.listMessages(first.id).catch((e: unknown) => e)) as ApiError
    expect(gone.status).toBe(404)
  })

  it('reusing a rotated refresh token revokes the whole session (why refresh must be single-flight)', async () => {
    const reused = getSession()?.refreshToken ?? ''
    expireAccessToken()
    await analyticsService.overview() // legitimate refresh: `reused` is now spent

    expect(await rawRefresh(reused)).toBe(401) // the replay is rejected…

    expireAccessToken()
    await expect(analyticsService.overview()).rejects.toMatchObject({ status: 401 }) // …and kills the family
    expect(getSession()).toBeNull()
  })

  it('sign-out revokes the refresh token on the server', async () => {
    await authService.login(EMAIL ?? '', PASSWORD ?? '')
    const refreshToken = getSession()?.refreshToken ?? ''

    await authService.logout()

    expect(getSession()).toBeNull()
    expect(await rawRefresh(refreshToken)).toBe(401)
  })
})
