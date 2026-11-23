import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { assessmentSchema, EMPTY_ASSESSMENT_FORM, toFormValues, type AssessmentFormValues } from '@/features/assessment/schema'
import { overview, prediction, REQUEST } from '@/test/fixtures'
import { bodyOf, jsonResponse, stubApi } from '@/test/helpers'
import { renderApp, signIn } from '@/test/render'

const VALID: AssessmentFormValues = {
  Age: '20',
  Gender: 'Female',
  Academic_Level: 'Undergraduate',
  Country: 'India',
  Study_Hours: '4',
  Avg_Daily_Usage_Hours: '4',
  Daily_Unlocks: '60',
  Most_Used_Platform: 'Instagram',
  Purpose_Of_Use: 'Entertainment',
  Sleep_Hours_Per_Night: '7',
  Physical_Activity_Hours: '1',
  Stress_Level: 'Medium',
}

describe('assessment schema', () => {
  const errorFor = (patch: Partial<AssessmentFormValues>, field: keyof AssessmentFormValues) => {
    const result = assessmentSchema.safeParse({ ...VALID, ...patch })
    return result.success ? null : result.error.issues.find((issue) => issue.path[0] === field)?.message ?? null
  }

  it('turns typed text into exactly the request the backend expects', () => {
    expect(assessmentSchema.parse(VALID)).toEqual(REQUEST)
  })

  it('accepts a decimal comma and decimal point', () => {
    expect(assessmentSchema.parse({ ...VALID, Sleep_Hours_Per_Night: '7,5', Study_Hours: '3.25' })).toMatchObject({
      Sleep_Hours_Per_Night: 7.5,
      Study_Hours: 3.25,
    })
  })

  it.each([
    ['empty', { Study_Hours: '' }, 'Study_Hours', /enter your study hours/i],
    ['text', { Study_Hours: 'abc' }, 'Study_Hours', /digits only/i],
    ['negative', { Sleep_Hours_Per_Night: '-1' }, 'Sleep_Hours_Per_Night', /digits only/i],
    ['more than a day', { Avg_Daily_Usage_Hours: '25' }, 'Avg_Daily_Usage_Hours', /24 hours/i],
    ['zero age', { Age: '0' }, 'Age', /greater than 0/i],
    ['implausible age', { Age: '150' }, 'Age', /120 or less/i],
    ['fractional unlocks', { Daily_Unlocks: '12.5' }, 'Daily_Unlocks', /whole number/i],
    ['no gender chosen', { Gender: '' as const }, 'Gender', /choose an option/i],
    ['unlisted country', { Country: 'Atlantis' as never }, 'Country', /choose an option/i],
  ] as const)('rejects %s', (_name, patch, field, message) => {
    expect(errorFor(patch, field)).toMatch(message)
  })

  it('allows the boundary values the backend allows', () => {
    expect(assessmentSchema.safeParse({ ...VALID, Study_Hours: '0', Daily_Unlocks: '0', Age: '1', Sleep_Hours_Per_Night: '24' }).success).toBe(true)
  })

  it('round-trips a saved assessment back into form values', () => {
    expect(toFormValues(REQUEST)).toEqual(VALID)
    expect(toFormValues({ Country: 'Brazil' }).Country).toBe('Other')
    expect(toFormValues({})).toEqual(EMPTY_ASSESSMENT_FORM)
  })
})

async function fillStep1(user: ReturnType<typeof userEvent.setup>) {
  await user.type(await screen.findByLabelText('Age'), '20')
  await user.click(screen.getByRole('radio', { name: 'Female' }))
  await user.click(screen.getByRole('radio', { name: 'Undergraduate' }))
  await user.selectOptions(screen.getByLabelText('Country'), 'India')
}

async function fillStep2(user: ReturnType<typeof userEvent.setup>) {
  await user.type(await screen.findByLabelText('Study time'), '4')
  await user.type(screen.getByLabelText('Social media time'), '4')
  await user.type(screen.getByLabelText('Phone unlocks'), '60')
  await user.selectOptions(screen.getByLabelText('Most used platform'), 'Instagram')
  await user.click(screen.getByRole('radio', { name: 'Entertainment' }))
}

async function fillStep3(user: ReturnType<typeof userEvent.setup>) {
  await user.type(await screen.findByLabelText('Sleep'), '7')
  await user.type(screen.getByLabelText('Physical activity'), '1')
  await user.click(screen.getByRole('radio', { name: 'Medium' }))
}

const next = (user: ReturnType<typeof userEvent.setup>, name: string | RegExp = 'Continue') =>
  user.click(screen.getByRole('button', { name }))

describe('assessment form', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('will not move on until the step is valid, and says what is missing', async () => {
    signIn()
    renderApp('/assessment')
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Continue' }))

    expect(await screen.findByText('Enter your age.')).toBeInTheDocument()
    expect(screen.getAllByText('Choose an option.')).toHaveLength(3)
    expect(screen.getByRole('heading', { level: 2, name: 'About you' })).toBeInTheDocument()
  })

  it('walks through every step, reviews, submits the exact request, and shows the backend result', async () => {
    signIn()
    const fetchMock = stubApi({
      'POST /predict': () => jsonResponse(200, prediction()),
      'GET /analytics/overview': () => jsonResponse(200, overview()),
    })
    const router = renderApp('/assessment')
    const user = userEvent.setup()

    await fillStep1(user)
    await next(user)
    expect(await screen.findByRole('heading', { level: 2, name: 'Study and phone use' })).toBeInTheDocument()

    await fillStep2(user)
    await next(user)
    expect(await screen.findByRole('heading', { level: 2, name: 'Sleep, activity and stress' })).toBeInTheDocument()

    await fillStep3(user)
    await next(user, 'Review answers')

    expect(await screen.findByRole('heading', { level: 2, name: 'Review your answers' })).toBeInTheDocument()
    expect(screen.getByText(/saves these answers/i)).toBeInTheDocument()
    expect(screen.getByText('7 h per night')).toBeInTheDocument()

    await next(user, 'Get my estimate')

    expect(await screen.findByRole('heading', { level: 1, name: 'Your result' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/assessment/result')
    expect(screen.getByText('Just completed')).toBeInTheDocument()
    expect(screen.getByText('6.3')).toBeInTheDocument()
    expect(bodyOf(fetchMock, 'POST /predict')).toEqual(REQUEST)
  })

  it('keeps earlier answers when going back and lets the review jump to a step to edit', async () => {
    signIn()
    stubApi({})
    renderApp('/assessment')
    const user = userEvent.setup()

    await fillStep1(user)
    await next(user)
    await fillStep2(user)
    await next(user)
    await fillStep3(user)
    await next(user, 'Review answers')

    await user.click(await screen.findByRole('button', { name: /edit about you/i }))
    expect(await screen.findByLabelText('Age')).toHaveValue('20')
    expect(screen.getByRole('radio', { name: 'Female' })).toBeChecked()
  })

  it('keeps the answers and explains the problem when the server fails', async () => {
    signIn()
    stubApi({ 'POST /predict': () => jsonResponse(500, { detail: 'boom' }) })
    renderApp('/assessment')
    const user = userEvent.setup()

    await fillStep1(user)
    await next(user)
    await fillStep2(user)
    await next(user)
    await fillStep3(user)
    await next(user, 'Review answers')
    await next(user, 'Get my estimate')

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent("We couldn't calculate your estimate")
    expect(alert).toHaveTextContent('Something went wrong on our side')
    expect(alert).not.toHaveTextContent('boom')
    expect(screen.getByRole('button', { name: 'Get my estimate' })).toBeEnabled()
  })

  it('sends the person back to the step a server-side field error belongs to', async () => {
    signIn()
    stubApi({
      'POST /predict': () =>
        jsonResponse(422, { detail: [{ loc: ['body', 'Sleep_Hours_Per_Night'], msg: 'rejected by the model service', type: 'x' }] }),
    })
    renderApp('/assessment')
    const user = userEvent.setup()

    await fillStep1(user)
    await next(user)
    await fillStep2(user)
    await next(user)
    await fillStep3(user)
    await next(user, 'Review answers')
    await next(user, 'Get my estimate')

    expect(await screen.findByRole('heading', { level: 2, name: 'Sleep, activity and stress' })).toBeInTheDocument()
    expect(screen.getByText('rejected by the model service')).toBeInTheDocument()
  })

  it('does not submit when Enter is pressed before the review step', async () => {
    signIn()
    const fetchMock = stubApi({})
    renderApp('/assessment')
    const user = userEvent.setup()

    await user.type(await screen.findByLabelText('Age'), '20{Enter}')

    expect((await screen.findAllByText('Choose an option.')).length).toBeGreaterThan(0)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
