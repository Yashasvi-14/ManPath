import type {
  AssessmentResponse,
  FeatureContribution,
  PredictionRequest,
  PredictionResponse,
} from '@/api/types'

/** Everything the result screen needs, whether it came from a fresh prediction or a saved assessment. */
export interface ResultViewModel {
  predictedScore: number
  /** Null when the assessment has no stored explanation. */
  baselineScore: number | null
  contributions: FeatureContribution[]
  inputs: Partial<PredictionRequest> | null
  /** ISO timestamp from the backend; null for a result that was just returned (the response has none). */
  completedAt: string | null
}

export function fromPrediction(response: PredictionResponse, input: PredictionRequest): ResultViewModel {
  return {
    predictedScore: response.predicted_score,
    baselineScore: response.baseline_score,
    contributions: response.feature_contributions,
    inputs: input,
    completedAt: null,
  }
}

export function fromAssessment(assessment: AssessmentResponse): ResultViewModel {
  return {
    predictedScore: assessment.predicted_score,
    baselineScore: assessment.explanation?.baseline_score ?? null,
    contributions: assessment.explanation?.feature_contributions ?? [],
    inputs: assessment.input_data,
    completedAt: assessment.created_at,
  }
}
