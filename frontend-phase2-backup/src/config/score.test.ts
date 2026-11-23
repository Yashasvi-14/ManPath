import { describe, expect, it } from 'vitest'
import { formatScore, formatScoreDelta, formatScoreWithScale, resolveScale, scoreAxisDomain } from '@/config/score'

describe('score scale', () => {
  it('assumes no bounds by default', () => {
    expect(formatScoreWithScale(7.4)).toBe(formatScore(7.4))
    expect(formatScoreWithScale(7.4)).not.toContain('/')
  })

  it('fits chart axes to the data when the scale is unknown', () => {
    const [lower, upper] = scoreAxisDomain({ min: null, max: null })
    expect(typeof lower).toBe('function')
    expect(typeof upper).toBe('function')
    if (typeof lower === 'function' && typeof upper === 'function') {
      expect(lower(3.2)).toBe(2)
      expect(upper(9.6)).toBe(11) // not clamped to any assumed maximum
    }
  })

  it('uses configured bounds independently', () => {
    expect(scoreAxisDomain({ min: 1, max: 10 })).toEqual([1, 10])
    const [lower, upper] = scoreAxisDomain({ min: 0, max: null })
    expect(lower).toBe(0)
    expect(typeof upper).toBe('function')
  })

  it('ignores an inconsistent configured range', () => {
    expect(resolveScale(10, 1)).toEqual({ min: null, max: null })
    expect(resolveScale(1, 10)).toEqual({ min: 1, max: 10 })
  })

  it('formats deltas with a sign and a true minus', () => {
    expect(formatScoreDelta(0.124)).toBe('+0.12')
    expect(formatScoreDelta(-0.4)).toBe('\u22120.40')
    expect(formatScoreDelta(0)).toBe('0.00')
  })
})
