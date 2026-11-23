import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { PredictionRequest, SimulationResponse } from '@/api/types'
import { assessment, REQUEST } from '@/test/fixtures'
import { bodyOf, calledPaths, jsonResponse, stubApi } from '@/test/helpers'
import { renderApp, signIn } from '@/test/render'

afterEach(() => vi.unstubAllGlobals())

const BASELINE = 6.2152
const ORIGINAL_SCORE = 6.339
const list = (items = [assessment()]) => jsonResponse(200, { assessments: items, total: items.length, skip: 0, limit: 1 })

/** A stand-in for the model: sleep moves the score, everything else doesn't. */
function simulate(request: PredictionRequest): SimulationResponse {
  const predicted = ORIGINAL_SCORE + (request.Sleep_Hours_Per_Night - 7) * 0.5
  return {
    hypothetical: true,
    predicted_score: predicted,
    baseline_score: BASELINE,
    score_difference: predicted - BASELINE,
    interpretation: 'This hypothetical scenario is estimated to be above the baseline.',
    model: 'RandomForestRegressor',
  }
}

function open(extra: Parameters<typeof stubApi>[0] = {}) {
  signIn()
  const fetchMock = stubApi({
    'GET /assessments/': () => list(),
    'POST /predict/simulate': (init) => jsonResponse(200, simulate(JSON.parse(String(init.body)))),
    ...extra,
  })
  renderApp('/what-if')
  return fetchMock
}

const sleepInput = () => screen.getByLabelText('Sleep')
const clearAndType = async (user: ReturnType<typeof userEvent.setup>, label: string, text: string) => {
  const input = screen.getByLabelText(label)
  await user.clear(input)
  await user.type(input, text)
}

describe('what-if', () => {
  it('starts from the latest assessment, labelled hypothetical, without calling the model yet', async () => {
    const fetchMock = open()
    expect(await screen.findByLabelText('Sleep')).toHaveValue('7')
    expect(screen.getByLabelText('Study time')).toHaveValue('4')
    expect(screen.getByLabelText('Phone unlocks')).toHaveValue('60')
    expect(screen.getByRole('radio', { name: 'Medium' })).toBeChecked()
    expect(screen.getByText(/Held constant: 20 years · Female · Undergraduate · India/)).toBeInTheDocument()
    expect(screen.getAllByText('Hypothetical').length).toBeGreaterThan(0)
    expect(screen.getByText('Change a habit to see a result')).toBeInTheDocument()
    expect(calledPaths(fetchMock)).toEqual(['/assessments/'])
  })

  it('simulates exactly the edited request and shows the hypothetical result with both comparisons', async () => {
    const fetchMock = open()
    const user = userEvent.setup()
    await screen.findByLabelText('Sleep')

    await clearAndType(user, 'Sleep', '9')

    expect(await screen.findByText('7.3', { selector: 'p' })).toBeInTheDocument() // 6.339 + 1.0
    expect(bodyOf(fetchMock, 'POST /predict/simulate')).toEqual({ ...REQUEST, Sleep_Hours_Per_Night: 9 })

    const panel = screen.getByRole('complementary', { name: 'Simulation result' })
    expect(within(panel).getAllByText('Hypothetical').length).toBeGreaterThan(0)
    expect(within(panel).getByText('Not saved')).toBeInTheDocument()
    expect(within(panel).getByText(/1\.00 points higher than your 6\.3 on/)).toBeInTheDocument() // vs the original assessment
    expect(within(panel).getByText(/1\.12 points higher than the baseline of 6\.2/)).toBeInTheDocument() // vs the baseline (backend)
    expect(within(panel).getByText('This hypothetical scenario is estimated to be above the baseline.')).toBeInTheDocument()
    expect(within(panel).getByText(/Sleep:/).parentElement).toHaveTextContent('7 h per night → 9 h per night')
    expect(within(panel).getByRole('img')).toHaveAccessibleName(/hypothetical score, 7\.3/)
  })

  it('never saves: only the simulate endpoint is called, never /predict', async () => {
    const fetchMock = open()
    const user = userEvent.setup()
    await screen.findByLabelText('Sleep')
    await clearAndType(user, 'Sleep', '8')
    await screen.findByText('Not saved')

    const paths = calledPaths(fetchMock)
    expect(paths).toContain('/predict/simulate')
    expect(paths).not.toContain('/predict')
    expect(paths.filter((path) => path === '/assessments/')).toHaveLength(1) // nothing re-listed: nothing was added
  })

  it('waits for typing to pause: several keystrokes make one request', async () => {
    const fetchMock = open()
    const user = userEvent.setup()
    await screen.findByLabelText('Sleep')
    await clearAndType(user, 'Sleep', '8.5')
    await screen.findByText('Not saved')

    const simulateCalls = calledPaths(fetchMock).filter((path) => path === '/predict/simulate')
    expect(simulateCalls).toHaveLength(1)
    expect(bodyOf(fetchMock, 'POST /predict/simulate')).toMatchObject({ Sleep_Hours_Per_Night: 8.5 })
  })

  it('treats the same number written differently as unchanged', async () => {
    const fetchMock = open()
    const user = userEvent.setup()
    await screen.findByLabelText('Sleep')
    await clearAndType(user, 'Sleep', '7.0')
    await new Promise((resolve) => setTimeout(resolve, 700))
    expect(calledPaths(fetchMock)).not.toContain('/predict/simulate')
    expect(screen.getByText('Change a habit to see a result')).toBeInTheDocument()
  })

  it('says "about the same" instead of inventing a difference', async () => {
    open()
    const user = userEvent.setup()
    await screen.findByLabelText('Sleep')
    await user.click(screen.getByRole('radio', { name: 'High' })) // the stand-in model ignores stress

    expect(await screen.findByText(/About the same as your 6\.3 on/)).toBeInTheDocument()
  })

  it('moves with the slider and keeps the number field in step', async () => {
    const fetchMock = open()
    await screen.findByLabelText('Sleep')
    fireEvent.change(screen.getByRole('slider', { name: /sleep, slider/i }), { target: { value: '9.5' } })

    expect(sleepInput()).toHaveValue('9.5')
    await screen.findByText('Not saved')
    expect(bodyOf(fetchMock, 'POST /predict/simulate')).toMatchObject({ Sleep_Hours_Per_Night: 9.5 })
  })

  it('validates like the assessment form and does not call the model for invalid answers', async () => {
    const fetchMock = open()
    const user = userEvent.setup()
    await screen.findByLabelText('Sleep')
    await clearAndType(user, 'Sleep', '30')

    expect(await screen.findByText(/A day has 24 hours/)).toBeInTheDocument()
    expect(screen.getByText('Fix the highlighted answers to run the simulation.')).toBeInTheDocument()
    await new Promise((resolve) => setTimeout(resolve, 700))
    expect(calledPaths(fetchMock)).not.toContain('/predict/simulate')
  })

  it('resets a single answer, then everything', async () => {
    const fetchMock = open()
    const user = userEvent.setup()
    await screen.findByLabelText('Sleep')
    await clearAndType(user, 'Sleep', '9')
    await clearAndType(user, 'Study time', '6')
    await screen.findByText('Not saved')

    await user.click(screen.getByRole('button', { name: 'Reset Sleep' }))
    expect(sleepInput()).toHaveValue('7')
    expect(screen.getByLabelText('Study time')).toHaveValue('6')

    await user.click(screen.getByRole('button', { name: 'Reset all' }))
    expect(screen.getByLabelText('Study time')).toHaveValue('4')
    expect(await screen.findByText('Change a habit to see a result')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Reset all' })).not.toBeInTheDocument()
    expect(calledPaths(fetchMock).length).toBeGreaterThan(1)
  })

  it('keeps the previous result visible, marked as updating, while a new one loads', async () => {
    signIn()
    let release: () => void = () => {}
    let call = 0
    stubApi({
      'GET /assessments/': () => list(),
      'POST /predict/simulate': async (init) => {
        const body = JSON.parse(String(init.body)) as PredictionRequest
        if (++call === 2) await new Promise<void>((resolve) => (release = resolve))
        return jsonResponse(200, simulate(body))
      },
    })
    renderApp('/what-if')
    const user = userEvent.setup()
    await screen.findByLabelText('Sleep')

    await clearAndType(user, 'Sleep', '9')
    await screen.findByText('7.3', { selector: 'p' })
    await clearAndType(user, 'Sleep', '8')

    const panel = screen.getByRole('complementary', { name: 'Simulation result' })
    await waitFor(() => expect(call).toBe(2)) // the second request is now in flight, held open
    await waitFor(() => expect(panel.firstElementChild).toHaveAttribute('aria-busy', 'true'))
    expect(within(panel).getByText('7.3', { selector: 'p' })).toBeInTheDocument() // old value, not blanked
    release()
    expect(await within(panel).findByText('6.8', { selector: 'p' })).toBeInTheDocument()
  })

  it('reports a simulation failure with a retry that works', async () => {
    signIn()
    let calls = 0
    stubApi({
      'GET /assessments/': () => list(),
      'POST /predict/simulate': (init) => (++calls === 1 ? jsonResponse(500, {}) : jsonResponse(200, simulate(JSON.parse(String(init.body))))),
    })
    renderApp('/what-if')
    const user = userEvent.setup()
    await screen.findByLabelText('Sleep')
    await clearAndType(user, 'Sleep', '9')

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent("We couldn't run that simulation")
    await user.click(within(alert).getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('7.3', { selector: 'p' })).toBeInTheDocument()
  })
})

describe('what-if without usable data', () => {
  it('asks for a first assessment when there is none', async () => {
    signIn()
    stubApi({ 'GET /assessments/': () => jsonResponse(200, { assessments: [], total: 0, skip: 0, limit: 1 }) })
    renderApp('/what-if')
    expect(await screen.findByRole('heading', { name: 'Complete an assessment first' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Sleep')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Start your first assessment' })).toHaveAttribute('href', '/assessment')
  })

  it('explains an assessment that is missing answers instead of simulating from guesses', async () => {
    signIn()
    stubApi({ 'GET /assessments/': () => list([assessment({ input_data: { Study_Hours: 4 } })]) })
    renderApp('/what-if')
    expect(await screen.findByText(/missing some answers/i)).toBeInTheDocument()
  })

  it('offers a retry when the latest assessment cannot be loaded', async () => {
    signIn()
    let calls = 0
    stubApi({ 'GET /assessments/': () => (++calls === 1 ? jsonResponse(500, {}) : list()) })
    renderApp('/what-if')
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }))
    expect(await screen.findByLabelText('Sleep')).toBeInTheDocument()
  })
})
