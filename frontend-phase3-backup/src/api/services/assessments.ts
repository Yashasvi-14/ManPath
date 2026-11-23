import { api } from '@/api/client'
import type { AssessmentListResponse, AssessmentResponse } from '@/api/types'

export interface ListAssessmentsParams {
  skip?: number
  limit?: number // backend allows 1–100, default 10
  signal?: AbortSignal
}

export const assessmentService = {
  // The trailing slash is part of the backend route (`GET /assessments/`).
  list: ({ skip = 0, limit = 10, signal }: ListAssessmentsParams = {}) =>
    api.get<AssessmentListResponse>('/assessments/', { query: { skip, limit }, signal }),

  get: (id: string, signal?: AbortSignal) =>
    api.get<AssessmentResponse>(`/assessments/${encodeURIComponent(id)}`, { signal }),
}
