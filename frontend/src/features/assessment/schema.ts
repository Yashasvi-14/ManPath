import { z } from 'zod'
import {
  ACADEMIC_LEVELS,
  GENDERS,
  PLATFORMS,
  PURPOSES,
  STRESS_LEVELS,
  type AcademicLevel,
  type Gender,
  type Platform,
  type PredictionRequest,
  type Purpose,
  type StressLevel,
} from '@/api/types'
import { COUNTRY_OPTIONS, type CountryOption } from '@/lib/options'

/**
 * Validation for the assessment form.
 *
 * Backend rules (backend/app/schemas/prediction.py) are enforced exactly:
 * hours and unlocks must be >= 0, age > 0, unlocks a whole number, and every
 * choice one of the allowed values.
 *
 * The backend sets no upper bounds. The limits below are UI-only plausibility
 * guards (a day has 24 hours; nobody is older than 120) that catch typos
 * before they become a misleading estimate. They are deliberately not part of
 * the backend contract.
 */
export const HOURS_PER_DAY_MAX = 24
export const AGE_MAX = 120

/** What the inputs hold while the person is typing. Numbers are strings until validated. */
export interface AssessmentFormValues {
  Age: string
  Gender: Gender | ''
  Academic_Level: AcademicLevel | ''
  Country: CountryOption | ''
  Study_Hours: string
  Avg_Daily_Usage_Hours: string
  Daily_Unlocks: string
  Most_Used_Platform: Platform | ''
  Purpose_Of_Use: Purpose | ''
  Sleep_Hours_Per_Night: string
  Physical_Activity_Hours: string
  Stress_Level: StressLevel | ''
}

export const EMPTY_ASSESSMENT_FORM: AssessmentFormValues = {
  Age: '',
  Gender: '',
  Academic_Level: '',
  Country: '',
  Study_Hours: '',
  Avg_Daily_Usage_Hours: '',
  Daily_Unlocks: '',
  Most_Used_Platform: '',
  Purpose_Of_Use: '',
  Sleep_Hours_Per_Night: '',
  Physical_Activity_Hours: '',
  Stress_Level: '',
}

const NUMBER_PATTERN = /^\d+(?:[.,]\d+)?$/

/** Typed text -> number, accepting a decimal comma. Further rules chain via `.pipe`. */
function numeric(label: string) {
  return z
    .string()
    .trim()
    .min(1, `Enter ${label}.`)
    .regex(NUMBER_PATTERN, 'Use digits only, for example 4 or 4.5.')
    .transform((text) => Number(text.replace(',', '.')))
}

const hours = (label: string) =>
  numeric(label).pipe(
    z
      .number()
      .min(0, 'Hours cannot be negative.')
      .max(HOURS_PER_DAY_MAX, `A day has ${HOURS_PER_DAY_MAX} hours. Enter ${HOURS_PER_DAY_MAX} or fewer.`),
  )

const choice = <T extends readonly [string, ...string[]]>(values: T) =>
  z.enum(values, { error: 'Choose an option.' })

export const assessmentSchema = z.object({
  Age: numeric('your age').pipe(
    z.number().gt(0, 'Age must be greater than 0.').max(AGE_MAX, `Enter an age of ${AGE_MAX} or less.`),
  ),
  Gender: choice(GENDERS),
  Academic_Level: choice(ACADEMIC_LEVELS),
  Country: choice(COUNTRY_OPTIONS),
  Study_Hours: hours('your study hours'),
  Avg_Daily_Usage_Hours: hours('your social media hours'),
  Daily_Unlocks: numeric('your daily unlocks').pipe(
    z.number().int('Enter a whole number of unlocks.').min(0, 'Unlocks cannot be negative.'),
  ),
  Most_Used_Platform: choice(PLATFORMS),
  Purpose_Of_Use: choice(PURPOSES),
  Sleep_Hours_Per_Night: hours('your sleep hours'),
  Physical_Activity_Hours: hours('your activity hours'),
  Stress_Level: choice(STRESS_LEVELS),
}) satisfies z.ZodType<PredictionRequest, AssessmentFormValues>

/* ───────────── Steps ───────────── */

export type AssessmentStepId = 'profile' | 'usage' | 'wellbeing'

export interface AssessmentStep {
  id: AssessmentStepId
  title: string
  description: string
  fields: readonly (keyof AssessmentFormValues)[]
}

export const ASSESSMENT_STEPS: readonly AssessmentStep[] = [
  {
    id: 'profile',
    title: 'About you',
    description: 'A few basics the estimate takes into account.',
    fields: ['Age', 'Gender', 'Academic_Level', 'Country'],
  },
  {
    id: 'usage',
    title: 'Study and phone use',
    description: 'Think about a typical day, not your best or worst one.',
    fields: ['Study_Hours', 'Avg_Daily_Usage_Hours', 'Daily_Unlocks', 'Most_Used_Platform', 'Purpose_Of_Use'],
  },
  {
    id: 'wellbeing',
    title: 'Sleep, activity and stress',
    description: 'How you usually rest, move and feel.',
    fields: ['Sleep_Hours_Per_Night', 'Physical_Activity_Hours', 'Stress_Level'],
  },
]

export function stepIndexForField(field: string): number {
  return ASSESSMENT_STEPS.findIndex((step) => (step.fields as readonly string[]).includes(field))
}

/** Convert a saved assessment's inputs back into form values (used by What-if in Phase 4). */
export function toFormValues(input: Partial<PredictionRequest>): AssessmentFormValues {
  const text = (value: number | undefined) => (value === undefined ? '' : String(value))
  return {
    ...EMPTY_ASSESSMENT_FORM,
    Age: text(input.Age),
    Gender: input.Gender ?? '',
    Academic_Level: input.Academic_Level ?? '',
    Country: (COUNTRY_OPTIONS as readonly string[]).includes(input.Country ?? '')
      ? (input.Country as CountryOption)
      : input.Country
        ? 'Other'
        : '',
    Study_Hours: text(input.Study_Hours),
    Avg_Daily_Usage_Hours: text(input.Avg_Daily_Usage_Hours),
    Daily_Unlocks: text(input.Daily_Unlocks),
    Most_Used_Platform: input.Most_Used_Platform ?? '',
    Purpose_Of_Use: input.Purpose_Of_Use ?? '',
    Sleep_Hours_Per_Night: text(input.Sleep_Hours_Per_Night),
    Physical_Activity_Hours: text(input.Physical_Activity_Hours),
    Stress_Level: input.Stress_Level ?? '',
  }
}

/** Same schema with its input/output types stated explicitly, for react-hook-form's resolver. */
export const assessmentFormSchema: z.ZodType<PredictionRequest, AssessmentFormValues> = assessmentSchema
