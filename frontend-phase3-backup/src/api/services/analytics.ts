import { api } from '@/api/client'
import type { AnalyticsOverviewResponse } from '@/api/types'

export const analyticsService = {
  overview: (signal?: AbortSignal) =>
    api.get<AnalyticsOverviewResponse>('/analytics/overview', { signal }),
}
