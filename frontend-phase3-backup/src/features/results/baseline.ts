import { formatNumber } from '@/lib/format'

/** Describes the gap to the baseline in words, so the meaning never depends on position or colour. */
export function describeBaselineGap(score: number, baseline: number): string {
  const gap = score - baseline
  if (Math.abs(gap) < 0.005) return 'in line with the baseline'
  const size = `${formatNumber(Math.abs(gap), 2)} points`
  return gap > 0 ? `${size} above the baseline` : `${size} below the baseline`
}
