import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { CategoricalTrend } from '@/api/types'
import { emptyOverview, overview } from '@/test/fixtures'
import { jsonResponse, stubApi } from '@/test/helpers'
import { renderApp, signIn } from '@/test/render'

afterEach(() => vi.unstubAllGlobals())

const STRESS: CategoricalTrend = {
  feature: 'Stress_Level',
  distribution: [
    { category: 'High', count: 5, percentage: 50 },
    { category: 'Low', count: 1, percentage: 10 },
    { category: 'Medium', count: 3, percentage: 30 },
    { category: 'Very High', count: 1, percentage: 10 },
  ],
  history: [
    { date: '2026-11-10T09:00:00Z', value: 'Medium' },
    { date: '2026-11-12T09:00:00Z', value: 'High' },
  ],
}
const PLATFORM: CategoricalTrend = {
  feature: 'Most_Used_Platform',
  distribution: [
    { category: 'TikTok', count: 2, percentage: 20 },
    { category: 'Instagram', count: 8, percentage: 80 },
  ],
  history: [{ date: '2026-11-12T09:00:00Z', value: 'Instagram' }],
}

function openAnalytics(body: unknown) {
  signIn()
  stubApi({ 'GET /analytics/overview': () => jsonResponse(200, body) })
  renderApp('/analytics')
}

const section = (name: string) => screen.getByRole('heading', { name }).closest('section') as HTMLElement

describe('analytics', () => {
  it('shows a loading state, then the summary from the backend', async () => {
    signIn()
    let release: () => void = () => {}
    const gate = new Promise<void>((resolve) => (release = resolve))
    stubApi({ 'GET /analytics/overview': async () => (await gate, jsonResponse(200, overview())) })
    renderApp('/analytics')

    expect(await screen.findByRole('status', { name: /loading your analytics/i })).toBeInTheDocument()
    release()

    const stats = (await screen.findByText('Assessments')).closest('dl') as HTMLElement
    expect(within(stats).getByText('Assessments').nextElementSibling).toHaveTextContent('2')
    expect(within(stats).getByText('Latest score').nextElementSibling).toHaveTextContent('6.3')
    expect(within(stats).getByText('Change since previous').nextElementSibling).toHaveTextContent('+0.14')
    expect(within(stats).getByText('Tracking since').nextElementSibling).toHaveTextContent('2026')
  })

  it('plots exactly the scores the API returned, with nothing added', async () => {
    openAnalytics(overview({ score_history: [
      { date: '2026-11-10T09:00:00Z', score: 6.2 },
      { date: '2026-11-14T09:00:00Z', score: 7.45 },
      { date: '2026-11-18T09:30:00Z', score: 5.9 },
    ] }))
    const table = await screen.findByRole('table', { name: /estimated score by assessment date/i })
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows.map((row) => within(row).getAllByRole('cell')[1]?.textContent)).toEqual(['6.2', '7.5', '5.9'])
    expect(screen.getByText(/dashed line is the model's baseline/i)).toBeInTheDocument()
  })

  it('shows each habit in the fixed order with its latest value and change, and a data table for its chart', async () => {
    const base = overview()
    openAnalytics({ ...base, habit_trends: [...base.habit_trends].reverse() })
    await screen.findByRole('heading', { name: 'Habits' })

    const titles = within(section('Habits')).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
    expect(titles).toEqual(['Study time', 'Social media time', 'Sleep', 'Physical activity', 'Phone unlocks'])

    const study = screen.getByRole('heading', { name: 'Study time' }).closest('div')?.parentElement as HTMLElement
    expect(study).toHaveTextContent('4 h per day')
    expect(study).toHaveTextContent('+1 h since last time')
    expect(within(study).getByRole('table', { name: /study time by assessment date/i })).toBeInTheDocument()
  })

  it('does not draw a trend for a habit with one reading', async () => {
    openAnalytics(overview())
    const activity = (await screen.findByRole('heading', { name: 'Physical activity' })).closest('div')?.parentElement as HTMLElement
    expect(activity).toHaveTextContent('1 h per day')
    expect(within(activity).getByText('A trend needs at least two assessments.')).toBeInTheDocument()
    expect(within(activity).queryByRole('table')).not.toBeInTheDocument()
  })

  it('lists stress in its natural order but other answers by frequency, with counts and percentages', async () => {
    openAnalytics(overview({ categorical_trends: [PLATFORM, STRESS] }))
    await screen.findByRole('heading', { name: 'Patterns in your answers' })

    const stress = screen.getByRole('list', { name: 'Stress level across all assessments' })
    expect(within(stress).getAllByRole('listitem').map((li) => li.textContent?.split(/\d/)[0])).toEqual(['Low', 'Medium', 'High', 'Very High'])
    expect(within(stress).getByText('High').parentElement).toHaveTextContent('5 · 50%')

    const platform = screen.getByRole('list', { name: 'Most used platform across all assessments' })
    expect(within(platform).getAllByRole('listitem')[0]).toHaveTextContent('Instagram')
  })

  it('shows the recent sequence only when there is more than one answer', async () => {
    openAnalytics(overview({ categorical_trends: [STRESS, PLATFORM] }))
    await screen.findByRole('heading', { name: 'Patterns in your answers' })
    expect(screen.getAllByText(/Most recent 2, oldest first/)).toHaveLength(1) // stress yes, platform (one answer) no
  })

  it('shows readable insights, the latest profile, and dashes for missing profile fields', async () => {
    openAnalytics(overview({ profile: { age: 20, gender: null, academic_level: 'Undergraduate', country: 'Other' } }))
    expect(await screen.findByText('Study time increased by 1.00 between your last two assessments.')).toBeInTheDocument()

    const profile = section('Your latest profile')
    expect(within(profile).getByText('Age').nextElementSibling).toHaveTextContent('20')
    expect(within(profile).getByText('Gender').nextElementSibling).toHaveTextContent('—')
    expect(within(profile).getByText('Country').nextElementSibling).toHaveTextContent('Other country')
    expect(within(profile).getByText(/most recent assessment/i)).toBeInTheDocument()
  })

  it('handles a single assessment without faking a trend', async () => {
    openAnalytics(
      overview({
        summary: { total_assessments: 1, latest_score: 6.339, previous_score: null, score_difference: null },
        score_history: [{ date: '2026-11-18T09:30:00Z', score: 6.339 }],
        insights: [],
      }),
    )
    expect(await screen.findByText(/complete another assessment to start seeing a trend/i)).toBeInTheDocument()
    const stats = screen.getByText('Change since previous').closest('div') as HTMLElement
    expect(stats).toHaveTextContent('—')
    expect(screen.getByText(/appear here once you've completed two/i)).toBeInTheDocument()
  })

  it('distinguishes "no changes" from "not enough data" for insights', async () => {
    openAnalytics(overview({ insights: [] }))
    expect(await screen.findByText('Nothing changed between your last two assessments.')).toBeInTheDocument()
  })

  it('invites a first assessment when there is no data', async () => {
    openAnalytics(emptyOverview())
    expect(await screen.findByRole('heading', { name: 'No analytics yet' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Start your first assessment' })).toHaveAttribute('href', '/assessment')
    expect(screen.queryByRole('heading', { name: 'Habits' })).not.toBeInTheDocument()
  })

  it('reports an error with a retry that works', async () => {
    signIn()
    let calls = 0
    stubApi({ 'GET /analytics/overview': () => (++calls === 1 ? jsonResponse(500, {}) : jsonResponse(200, overview())) })
    renderApp('/analytics')
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { name: 'Score over time' })).toBeInTheDocument()
  })
})
