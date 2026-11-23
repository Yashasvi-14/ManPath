import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { emptyOverview, overview } from '@/test/fixtures'
import { jsonResponse, stubApi } from '@/test/helpers'
import { renderApp, signIn } from '@/test/render'

afterEach(() => vi.unstubAllGlobals())

function openDashboard(body: unknown, status = 200) {
  signIn()
  stubApi({ 'GET /analytics/overview': () => jsonResponse(status, body) })
  renderApp('/dashboard')
}

describe('dashboard', () => {
  it('shows a loading state, then the real numbers from the analytics endpoint', async () => {
    signIn()
    let release: () => void = () => {}
    const gate = new Promise<void>((resolve) => (release = resolve))
    stubApi({ 'GET /analytics/overview': async () => (await gate, jsonResponse(200, overview())) })
    renderApp('/dashboard')

    expect(await screen.findByRole('status', { name: /loading your dashboard/i })).toBeInTheDocument()
    release()

    expect(await screen.findByText('6.3', { selector: 'p' })).toBeInTheDocument()
    expect(screen.getByText(/Up 0\.14 from your previous assessment, and that's 0\.12 points above the baseline/)).toBeInTheDocument()
    expect(screen.getByText('Assessments').nextElementSibling).toHaveTextContent('2')
  })

  it('has one clear call to action and a link to the explanation', async () => {
    openDashboard(overview())
    await screen.findByText('6.3', { selector: 'p' })
    const main = screen.getByRole('main')
    expect(within(main).getByRole('link', { name: 'New assessment' })).toHaveAttribute('href', '/assessment')
    expect(within(main).getByRole('link', { name: 'See what shaped it' })).toHaveAttribute('href', '/assessment/result')
  })

  it('summarises each habit with its latest value and change, using readable names', async () => {
    openDashboard(overview())
    await screen.findByText('6.3', { selector: 'p' })
    const habits = screen.getByRole('heading', { name: 'Your habits' }).parentElement as HTMLElement

    expect(within(habits).getByText('Study time').nextElementSibling).toHaveTextContent('4 h per day')
    expect(within(habits).getByText('Study time').nextElementSibling).toHaveTextContent('+1 h since last time')
    expect(within(habits).getByText('Social media time').nextElementSibling).toHaveTextContent('\u22121 h since last time')
    expect(within(habits).getByText('Sleep').nextElementSibling).toHaveTextContent('No change')
    // Only one reading so far: a value, but no change to report.
    expect(within(habits).getByText('Physical activity').nextElementSibling).not.toHaveTextContent('since last time')
    expect(within(habits).queryByText(/_/)).not.toBeInTheDocument()
  })

  it("shows the backend's insights with readable feature names", async () => {
    openDashboard(overview())
    expect(await screen.findByText('Study time increased by 1.00 between your last two assessments.')).toBeInTheDocument()
  })

  it('exposes the score history to screen readers as a table', async () => {
    openDashboard(overview())
    await screen.findByText('6.3', { selector: 'p' })
    const table = screen.getByRole('table', { name: /estimated score by assessment date/i })
    expect(within(table).getAllByRole('row')).toHaveLength(3) // header + two assessments
  })

  it('with a single assessment, omits the change and asks for a second one instead of faking a trend', async () => {
    openDashboard(
      overview({
        summary: { total_assessments: 1, latest_score: 6.339, previous_score: null, score_difference: null },
        score_history: [{ date: '2026-11-18T09:30:00Z', score: 6.339 }],
        insights: [],
      }),
    )
    expect(await screen.findByText(/That's 0\.12 points above the baseline/)).toBeInTheDocument()
    expect(screen.queryByText(/from your previous assessment/)).not.toBeInTheDocument()
    expect(screen.getByText(/complete another assessment to start seeing a trend/i)).toBeInTheDocument()
    expect(screen.getByText(/appear here once you've completed two/i)).toBeInTheDocument()
  })

  it("doesn't say observations are pending when there simply were no changes", async () => {
    openDashboard(overview({ insights: [] }))
    expect(await screen.findByText('Nothing changed between your last two assessments.')).toBeInTheDocument()
    expect(screen.queryByText(/once you've completed two/i)).not.toBeInTheDocument()
  })

  it('invites a first assessment when there is no data, without inventing any numbers', async () => {
    openDashboard(emptyOverview())
    expect(await screen.findByRole('heading', { name: 'Take your first assessment' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Start your first assessment' })).toHaveAttribute('href', '/assessment')
    expect(screen.queryByText('Estimated score')).not.toBeInTheDocument()
  })

  it('reports an error with a retry that works', async () => {
    signIn()
    let calls = 0
    stubApi({
      'GET /analytics/overview': () => (++calls === 1 ? jsonResponse(500, { detail: 'db down' }) : jsonResponse(200, overview())),
    })
    renderApp('/dashboard')

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent("We couldn't load your dashboard")
    expect(alert).not.toHaveTextContent('db down')

    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('6.3', { selector: 'p' })).toBeInTheDocument()
  })

  it('always carries the non-clinical disclaimer when a score is shown', async () => {
    openDashboard(overview())
    expect(await screen.findByText(/isn't a clinical assessment or a diagnosis/i)).toBeInTheDocument()
  })
})
