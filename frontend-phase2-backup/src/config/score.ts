import { env } from '@/config/env'
import { formatNumber, formatSigned } from '@/lib/format'

/**
 * Score scale configuration.
 *
 * The model's official theoretical score range has NOT been verified (the
 * training data is observed to span roughly 3–10, but that is an observation,
 * not a definition). So this module never assumes bounds:
 *
 *  - The score shown is always exactly what the backend returned.
 *  - Nothing is clamped, rejected or flagged for being outside a range.
 *  - Charts fit their axes to the data unless a bound is configured through
 *    VITE_SCORE_SCALE_MIN / VITE_SCORE_SCALE_MAX once the range is verified.
 */

export interface ScoreScale {
  min: number | null
  max: number | null
}

export function resolveScale(min: number | null, max: number | null): ScoreScale {
  if (min !== null && max !== null && min >= max) {
    console.warn(
      '[ManPath] Ignoring score scale: VITE_SCORE_SCALE_MIN must be lower than VITE_SCORE_SCALE_MAX.',
    )
    return { min: null, max: null }
  }
  return { min, max }
}

export const scoreScale: ScoreScale = resolveScale(env.scoreScaleMin, env.scoreScaleMax)

/** True only when both bounds were configured. */
export const isScoreScaleKnown = scoreScale.min !== null && scoreScale.max !== null

export const SCORE_DECIMALS = 1
export const DELTA_DECIMALS = 2

/** Padding (in score points) added around the data when a bound is not configured. */
const AXIS_PADDING = 0.5

export function formatScore(score: number): string {
  return formatNumber(score, SCORE_DECIMALS)
}

/** "7.4 / 10" when a maximum is configured, otherwise just "7.4". */
export function formatScoreWithScale(score: number): string {
  const base = formatScore(score)
  return scoreScale.max !== null ? `${base} / ${formatNumber(scoreScale.max, 0)}` : base
}

/** Signed difference, e.g. "+0.12" or "−0.40". */
export function formatScoreDelta(delta: number): string {
  return formatSigned(delta, DELTA_DECIMALS)
}

export type AxisBound = number | ((dataValue: number) => number)

/**
 * Recharts axis domain for score charts. A configured bound wins; an
 * unconfigured bound is derived from the data returned by the backend.
 */
export function scoreAxisDomain(scale: ScoreScale = scoreScale): [AxisBound, AxisBound] {
  const lower: AxisBound = scale.min ?? ((dataMin: number) => Math.floor(dataMin - AXIS_PADDING))
  const upper: AxisBound = scale.max ?? ((dataMax: number) => Math.ceil(dataMax + AXIS_PADDING))
  return [lower, upper]
}
