import type { PredictionRequest, PredictionResponse } from '@/api/types'

/**
 * Router state handed from the assessment form to the result screen.
 * `POST /predict` returns no assessment id, so the response itself is carried
 * along. Router state lives in the history entry, so it survives a reload.
 */
export interface AssessmentResultState {
  result: PredictionResponse
  input: PredictionRequest
}

export function isAssessmentResultState(value: unknown): value is AssessmentResultState {
  if (typeof value !== 'object' || value === null) return false
  const { result, input } = value as Partial<AssessmentResultState>
  return (
    typeof result?.predicted_score === 'number' &&
    typeof result.baseline_score === 'number' &&
    Array.isArray(result.feature_contributions) &&
    typeof input === 'object' &&
    input !== null
  )
}
