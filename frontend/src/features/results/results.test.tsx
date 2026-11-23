import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ContributionChart } from '@/features/results/ContributionChart'
import { HowToRead } from '@/features/results/HowToRead'
import { ScoreSummary } from '@/features/results/ScoreSummary'
import { assessment, CONTRIBUTIONS, prediction, REQUEST } from '@/test/fixtures'
import { jsonResponse, stubApi } from '@/test/helpers'
import { renderApp, signIn } from '@/test/render'

const MINUS = '\u2212'

describe('ScoreSummary', () => {
  it('shows the score as returned and describes the baseline gap in words', () => {
    render(<ScoreSummary score={6.339} baseline={6.215} />)
    expect(screen.getByText('6.3')).toBeInTheDocument()
    expect(screen.getByText(/0\.12 points above the baseline/)).toBeInTheDocument()
    expect(screen.getByRole('img')).toHaveAccessibleName(/6\.3 is 0\.12 points above the baseline of 6\.2/)
  })

  it('describes a score below the baseline', () => {
    render(<ScoreSummary score={5.1} baseline={6.2} />)
    expect(screen.getByText(/1\.10 points below the baseline/)).toBeInTheDocument()
  })

  it('does not clamp or reject scores outside any assumed range', () => {
    render(<ScoreSummary score={12.4} baseline={6.2} />)
    expect(screen.getByText('12.4')).toBeInTheDocument()
    expect(screen.queryByText(/\/ 10/)).not.toBeInTheDocument()
  })

  it('shows only the score when there is no baseline', () => {
    render(<ScoreSummary score={6.3} baseline={null} />)
    expect(screen.getByText('6.3')).toBeInTheDocument()
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })
})

describe('ContributionChart', () => {
  const rows = () => within(screen.getByRole('list')).getAllByRole('listitem')

  it('lists the six largest factors first, with signed values and plain-language text', () => {
    render(<ContributionChart contributions={[...CONTRIBUTIONS].reverse()} inputs={REQUEST} />)

    expect(rows()).toHaveLength(6)
    expect(rows()[0]).toHaveTextContent('Phone unlocks')
    expect(rows()[0]).toHaveTextContent('+0.25')
    expect(rows()[0]).toHaveTextContent('raises your estimate by 0.25 points')
    expect(rows()[2]).toHaveTextContent('Most used platform')
    expect(rows()[2]).toHaveTextContent(`${MINUS}0.19`)
    expect(rows()[2]).toHaveTextContent('lowers your estimate by 0.19 points')
  })

  it("shows the person's own answer beside each factor, mapping Grouped_country to Country", () => {
    render(<ContributionChart contributions={CONTRIBUTIONS} inputs={REQUEST} />)
    expect(rows()[1]).toHaveTextContent('4 h per day')
    expect(rows()[4]).toHaveTextContent('Country')
    expect(rows()[4]).toHaveTextContent('India')
    expect(screen.queryByText(/Grouped_country/)).not.toBeInTheDocument()
  })

  it('expands to every factor and back', async () => {
    render(<ContributionChart contributions={CONTRIBUTIONS} inputs={REQUEST} />)
    const toggle = screen.getByRole('button', { name: 'Show 6 more factors' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')

    await userEvent.click(toggle)
    expect(rows()).toHaveLength(12)
    expect(screen.getByRole('button', { name: 'Show fewer factors' })).toHaveAttribute('aria-expanded', 'true')

    await userEvent.click(screen.getByRole('button', { name: 'Show fewer factors' }))
    expect(rows()).toHaveLength(6)
  })

  it('has no toggle when everything already fits', () => {
    render(<ContributionChart contributions={CONTRIBUTIONS.slice(0, 4)} inputs={REQUEST} />)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('scales bars to the largest contribution, so the biggest bar is half the track', () => {
    const { container } = render(<ContributionChart contributions={CONTRIBUTIONS} inputs={REQUEST} />)
    const bars = [...container.querySelectorAll<HTMLElement>('li [style*="width"]')]
    expect(bars[0]?.style.width).toBe('50%')
    expect(parseFloat(bars[1]?.style.width ?? '0')).toBeCloseTo((0.2162 / 0.254) * 50, 1)
  })

  it('treats a negligible contribution as almost no effect', () => {
    render(<ContributionChart contributions={[{ feature: 'Age', contribution: 0.001 }, { feature: 'Gender', contribution: 0.2 }]} inputs={null} />)
    expect(screen.getByText(/Age: almost no effect/)).toBeInTheDocument()
  })
})

describe('HowToRead', () => {
  it("spells out this result's own arithmetic", () => {
    render(<HowToRead predictedScore={6.339} baselineScore={6.215} />)
    expect(screen.getByText(/6\.22 baseline \+ 0\.12 from your answers = 6\.34 estimate/)).toBeInTheDocument()
    expect(screen.getByText(/not what is causing anything/i)).toBeInTheDocument()
  })

  it('shows a minus when the answers pull the estimate below the baseline', () => {
    render(<HowToRead predictedScore={5.9} baselineScore={6.2} />)
    expect(screen.getByText(/6\.20 baseline \u2212 0\.30 from your answers = 5\.90 estimate/)).toBeInTheDocument()
  })

  it('omits the arithmetic when there is no baseline', () => {
    render(<HowToRead predictedScore={6.339} baselineScore={null} />)
    expect(screen.queryByText(/from your answers =/)).not.toBeInTheDocument()
  })
})

describe('result page', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('renders the backend response it was handed, with the non-clinical disclaimer', async () => {
    signIn()
    const fetchMock = stubApi({})
    renderApp({ pathname: '/assessment/result', state: { result: prediction(), input: REQUEST } })

    expect(await screen.findByText('Just completed')).toBeInTheDocument()
    expect(screen.getByText('6.3')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'What shaped this estimate' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'How to read this' })).toBeInTheDocument()
    expect(screen.getByText(/isn't a clinical assessment or a diagnosis/i)).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled() // nothing to fetch: the data came from the prediction itself
  })

  it('falls back to the most recent saved assessment when opened directly', async () => {
    signIn()
    stubApi({ 'GET /assessments/': () => jsonResponse(200, { assessments: [assessment()], total: 1, skip: 0, limit: 1 }) })
    renderApp('/assessment/result')

    expect(await screen.findByText('6.3', { selector: 'p' })).toBeInTheDocument()
    expect(screen.queryByText('Just completed')).not.toBeInTheDocument()
    expect(screen.getByText(/2026/)).toBeInTheDocument() // the saved date
    expect(screen.getByText('Your answers')).toBeInTheDocument()
  })

  it('says so, instead of inventing a breakdown, when an old assessment has no explanation', async () => {
    signIn()
    stubApi({
      'GET /assessments/': () => jsonResponse(200, { assessments: [assessment({ explanation: null })], total: 1, skip: 0, limit: 1 }),
    })
    renderApp('/assessment/result')

    expect(await screen.findByText(/breakdown wasn't stored/i)).toBeInTheDocument()
    expect(screen.queryByRole('img')).not.toBeInTheDocument() // no baseline, so no rail
  })

  it('invites a first assessment when there are none', async () => {
    signIn()
    stubApi({ 'GET /assessments/': () => jsonResponse(200, { assessments: [], total: 0, skip: 0, limit: 1 }) })
    renderApp('/assessment/result')

    expect(await screen.findByRole('heading', { name: 'No results yet' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Start an assessment' })).toHaveAttribute('href', '/assessment')
  })

  it('offers a retry when the latest result cannot be loaded', async () => {
    signIn()
    let calls = 0
    stubApi({
      'GET /assessments/': () => (++calls === 1 ? jsonResponse(500, { detail: 'x' }) : jsonResponse(200, { assessments: [assessment()], total: 1, skip: 0, limit: 1 })),
    })
    renderApp('/assessment/result')

    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('6.3')).toBeInTheDocument()
  })
})

