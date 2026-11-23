import type { PredictionRequest } from '@/api/types'
import type { AssessmentFormValues } from '@/features/assessment/schema'

/**
 * What a person can vary in a simulation: habits and behaviour. Demographics (age, gender, academic
 * level, country) are not habits, so they stay as they were in the latest assessment.
 */
export const NUMBER_FIELDS = [
  'Study_Hours',
  'Avg_Daily_Usage_Hours',
  'Daily_Unlocks',
  'Sleep_Hours_Per_Night',
  'Physical_Activity_Hours',
] as const satisfies readonly (keyof AssessmentFormValues)[]

export const CHOICE_FIELDS = ['Stress_Level', 'Most_Used_Platform', 'Purpose_Of_Use'] as const satisfies readonly (keyof AssessmentFormValues)[]

export const EDITABLE_FIELDS = [...NUMBER_FIELDS, ...CHOICE_FIELDS] as const
export type EditableField = (typeof EDITABLE_FIELDS)[number]

export const FIXED_FIELDS = ['Age', 'Gender', 'Academic_Level', 'Country'] as const satisfies readonly (keyof AssessmentFormValues)[]

/** Hour-based habits get a slider; a day has 24 hours, so that is the real upper limit. */
export const SLIDER_FIELDS: ReadonlySet<string> = new Set([
  'Study_Hours',
  'Avg_Daily_Usage_Hours',
  'Sleep_Hours_Per_Night',
  'Physical_Activity_Hours',
])

export interface Change {
  field: EditableField
  from: PredictionRequest[EditableField]
  to: PredictionRequest[EditableField]
}

/** The editable answers that differ between two complete requests. */
export function describeChanges(original: PredictionRequest, current: PredictionRequest): Change[] {
  return EDITABLE_FIELDS.flatMap((field) =>
    original[field] === current[field] ? [] : [{ field, from: original[field], to: current[field] }],
  )
}

/** A typed number compared by value ("4", "4.0" and "4,0" are the same answer). */
export function sameAnswer(a: string, b: string): boolean {
  const normalise = (text: string) => text.trim().replace(',', '.')
  const x = Number(normalise(a))
  const y = Number(normalise(b))
  return normalise(a) === normalise(b) || (normalise(a) !== '' && normalise(b) !== '' && Number.isFinite(x) && x === y)
}
