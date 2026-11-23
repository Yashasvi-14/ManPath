import { scoreScale, type ScoreScale } from '@/config/score'

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

/**
 * Maps scores to 3–97 % positions on a rail anchored at the baseline.
 *
 * Unless a score scale is configured the rail is *relative*: its half-width is
 * the largest gap from the baseline (at least 1 point, with headroom), so no
 * minimum or maximum is implied.
 */
export function createRailScale(values: number[], baseline: number, scale: ScoreScale = scoreScale) {
  const largestGap = Math.max(...values.map((value) => Math.abs(value - baseline)), 0)
  const span = Math.max(1, largestGap * 1.25)
  const low = scale.min ?? baseline - span
  const high = scale.max ?? baseline + span
  return (value: number) => clamp(((value - low) / (high - low)) * 100, 3, 97)
}

export { clamp }
