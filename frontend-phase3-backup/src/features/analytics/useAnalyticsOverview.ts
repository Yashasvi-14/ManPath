import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '@/api/queryKeys'
import { analyticsService } from '@/api/services/analytics'

/** One request feeds the dashboard and the analytics page; both share this cache entry. */
export function useAnalyticsOverview() {
  return useQuery({
    queryKey: queryKeys.analytics,
    queryFn: ({ signal }) => analyticsService.overview(signal),
  })
}
