import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { assessment, assessmentSeries } from '@/test/fixtures'
import { jsonResponse, stubApi } from '@/test/helpers'
import { renderApp, signIn } from '@/test/render'

afterEach(() => vi.unstubAllGlobals())

/** Backend-like paging over a fixed series: honours skip and limit and reports the total. */
function serveSeries(total: number) {
  const all = assessmentSeries(total)
  return stubApi({
    'GET /assessments/': (_init, url) => {
      const skip = Number(url.searchParams.get('skip') ?? 0)
      const limit = Number(url.searchParams.get('limit') ?? 10)
      return jsonResponse(200, { assessments: all.slice(skip, skip + limit), total, skip, limit })
    },
  })
}

describe('history list', () => {
  it('shows a loading state, then each assessment with its score and a link to its detail', async () => {
    signIn()
    let release: () => void = () => {}
    const gate = new Promise<void>((resolve) => (release = resolve))
    const all = assessmentSeries(3)
    stubApi({ 'GET /assessments/': async () => (await gate, jsonResponse(200, { assessments: all, total: 3, skip: 0, limit: 11 })) })
    renderApp('/history')

    expect(await screen.findByRole('status', { name: /loading your history/i })).toBeInTheDocument()
    release()

    const rows = within(await screen.findByRole('list', { name: 'Assessments' })).getAllByRole('listitem')
    expect(rows).toHaveLength(3)
    expect(within(rows[0] as HTMLElement).getByText('6.2')).toBeInTheDocument() // newest first: 6 + 0.2
    expect(within(rows[0] as HTMLElement).getByRole('link')).toHaveAttribute('href', `/history/${all[0]?.id}`)
    expect(rows[0]).toHaveTextContent('Biggest factor: Phone unlocks (+0.25)')
  })

  it('reports the change since the next-older assessment, and marks the very first one', async () => {
    signIn()
    serveSeries(3)
    renderApp('/history')

    const rows = within(await screen.findByRole('list', { name: 'Assessments' })).getAllByRole('listitem')
    expect(rows[0]).toHaveTextContent('Up 0.10 since the one before')
    expect(rows[1]).toHaveTextContent('Up 0.10 since the one before')
    expect(rows[2]).toHaveTextContent('First assessment')
  })

  it('says when nothing changed', async () => {
    signIn()
    const twin = assessment({ id: '22222222-2222-4222-8222-222222222222', created_at: '2026-11-10T09:00:00Z' })
    stubApi({ 'GET /assessments/': () => jsonResponse(200, { assessments: [assessment(), twin], total: 2, skip: 0, limit: 11 }) })
    renderApp('/history')
    expect(await screen.findByText('No change since the one before')).toBeInTheDocument()
  })

  it('shows no pagination when everything fits on one page', async () => {
    signIn()
    serveSeries(4)
    renderApp('/history')
    await screen.findByRole('list', { name: 'Assessments' })
    expect(screen.queryByRole('navigation', { name: 'Pagination' })).not.toBeInTheDocument()
    expect(screen.getByText('4 assessments')).toBeInTheDocument()
  })
})

describe('history pagination', () => {
  it('pages through the backend with skip/limit, keeping the page in the address', async () => {
    signIn()
    const fetchMock = serveSeries(23)
    const router = renderApp('/history')
    const user = userEvent.setup()

    const rowCount = async () => within(await screen.findByRole('list', { name: 'Assessments' })).getAllByRole('listitem').length

    expect(await rowCount()).toBe(10) // 11 are requested, 10 are shown
    expect(screen.getByRole('navigation', { name: 'Pagination' })).toHaveTextContent('Showing 1–10 of 23')
    expect(screen.getByRole('button', { name: /newer/i })).toBeDisabled()
    const firstRequest = new URL(String(fetchMock.mock.calls[0]?.[0]))
    expect(firstRequest.searchParams.get('skip')).toBe('0')
    expect(firstRequest.searchParams.get('limit')).toBe('11')

    await user.click(screen.getByRole('button', { name: /older/i }))
    expect(await screen.findByText(/Showing 11–20 of 23/)).toBeInTheDocument()
    expect(router.state.location.search).toBe('?page=2')
    expect(new URL(String(fetchMock.mock.calls.at(-1)?.[0])).searchParams.get('skip')).toBe('10')

    await user.click(screen.getByRole('button', { name: /older/i }))
    expect(await screen.findByText(/Showing 21–23 of 23/)).toBeInTheDocument()
    expect(await rowCount()).toBe(3)
    expect(screen.getByRole('button', { name: /older/i })).toBeDisabled()
    // The last page still reports the change for its final row against the very first assessment: none exists.
    expect(screen.getByText('First assessment')).toBeInTheDocument()
  })

  it('opens directly on the page in the address, and the last row of a page compares with the next page', async () => {
    signIn()
    serveSeries(23)
    renderApp('/history?page=2')
    const rows = within(await screen.findByRole('list', { name: 'Assessments' })).getAllByRole('listitem')
    expect(rows).toHaveLength(10)
    expect(rows[9]).toHaveTextContent('Up 0.10 since the one before') // compared with the look-ahead row
  })

  it('handles a page number past the end without inventing data', async () => {
    signIn()
    serveSeries(5)
    renderApp('/history?page=9')
    expect(await screen.findByRole('heading', { name: "That page doesn't exist" })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Back to the first page' }))
    expect(await screen.findByRole('list', { name: 'Assessments' })).toBeInTheDocument()
  })

  it.each(['abc', '0', '-3', '1.5'])('treats a nonsense page (%s) as page 1', async (value) => {
    signIn()
    const fetchMock = serveSeries(25)
    renderApp(`/history?page=${value}`)
    await screen.findByRole('list', { name: 'Assessments' })
    expect(new URL(String(fetchMock.mock.calls[0]?.[0])).searchParams.get('skip')).toBe('0')
  })
})

describe('history states', () => {
  it('invites a first assessment when there are none', async () => {
    signIn()
    stubApi({ 'GET /assessments/': () => jsonResponse(200, { assessments: [], total: 0, skip: 0, limit: 11 }) })
    renderApp('/history')
    expect(await screen.findByRole('heading', { name: 'No assessments yet' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Start your first assessment' })).toHaveAttribute('href', '/assessment')
  })

  it('shows an error with a retry that works', async () => {
    signIn()
    let calls = 0
    const all = assessmentSeries(2)
    stubApi({
      'GET /assessments/': () => (++calls === 1 ? jsonResponse(500, { detail: 'x' }) : jsonResponse(200, { assessments: all, total: 2, skip: 0, limit: 11 })),
    })
    renderApp('/history')
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('list', { name: 'Assessments' })).toBeInTheDocument()
  })
})

describe('assessment detail', () => {
  const ID = '11111111-1111-4111-8111-111111111111'

  it('shows the saved assessment with its explanation, answers and model version', async () => {
    signIn()
    stubApi({ [`GET /assessments/${ID}`]: () => jsonResponse(200, assessment()) })
    renderApp(`/history/${ID}`)

    expect(await screen.findByText('6.3', { selector: 'p' })).toBeInTheDocument()
    expect(screen.getByText('Model version v1')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'What shaped this estimate' })).toBeInTheDocument()
    expect(screen.getByText('Your answers')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: /back to history/i })[0]).toHaveAttribute('href', '/history')
  })

  it.each([404, 422])('explains a missing or malformed assessment (HTTP %i) instead of showing an error', async (status) => {
    signIn()
    stubApi({ [`GET /assessments/${ID}`]: () => jsonResponse(status, { detail: 'Assessment not found' }) })
    renderApp(`/history/${ID}`)
    expect(await screen.findByRole('heading', { name: "We can't find that assessment" })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('offers a retry on a server error', async () => {
    signIn()
    let calls = 0
    stubApi({ [`GET /assessments/${ID}`]: () => (++calls === 1 ? jsonResponse(500, {}) : jsonResponse(200, assessment())) })
    renderApp(`/history/${ID}`)
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('6.3', { selector: 'p' })).toBeInTheDocument()
  })

  it('opens from a row in the list', async () => {
    signIn()
    const all = assessmentSeries(2)
    stubApi({
      'GET /assessments/': () => jsonResponse(200, { assessments: all, total: 2, skip: 0, limit: 11 }),
      [`GET /assessments/${all[0]?.id}`]: () => jsonResponse(200, all[0]),
    })
    renderApp('/history')
    await userEvent.click((await screen.findAllByRole('link', { name: /Biggest factor/ }))[0] as HTMLElement)
    expect(await screen.findByText('Model version v1')).toBeInTheDocument()
  })
})
