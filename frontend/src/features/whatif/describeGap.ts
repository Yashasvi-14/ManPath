import { formatNumber } from '@/lib/format'

/** Plain words for a gap, never "better" or "worse": that is not something a score difference can say. */
export function describeGap(delta: number, reference: string): string {
  if (Math.abs(delta) < 0.005) return `About the same as ${reference}`
  return `${formatNumber(Math.abs(delta), 2)} points ${delta > 0 ? 'higher' : 'lower'} than ${reference}`
}
