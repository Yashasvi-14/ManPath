import { api } from '@/api/client'
import type { PredictionRequest, PredictionResponse, SimulationResponse } from '@/api/types'

export const predictionService = {
  /** Saves a real assessment. */
  predict: (body: PredictionRequest) => api.post<PredictionResponse>('/predict', body),
  /** Hypothetical only: nothing is saved. */
  simulate: (body: PredictionRequest, signal?: AbortSignal) =>
    api.post<SimulationResponse>('/predict/simulate', body, { signal }),
}
