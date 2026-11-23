import { describe, expect, it } from 'vitest'
import { featureLabel, humanizeInsight } from '@/lib/features'

describe('feature labels', () => {
  it('maps the model country key to "Country"', () => {
    expect(featureLabel('Grouped_country')).toBe('Country')
  })

  it('never shows raw keys for unknown features', () => {
    expect(featureLabel('Some_new_feature')).toBe('Some new feature')
  })
})

describe('humanizeInsight', () => {
  it('replaces feature keys and leaves the rest of the sentence alone', () => {
    expect(humanizeInsight('Study_Hours increased by 1.00 between your last two assessments.')).toBe(
      'Study time increased by 1.00 between your last two assessments.',
    )
    expect(humanizeInsight('Your recorded Stress Level changed from High to Low.')).toBe(
      'Your recorded stress level changed from High to Low.',
    )
  })

  it('maps the title-cased names the backend writes for categorical changes', () => {
    expect(humanizeInsight('Your recorded Most Used Platform changed from YouTube to Instagram.')).toBe(
      'Your recorded most used platform changed from YouTube to Instagram.',
    )
    expect(humanizeInsight('Your recorded Purpose Of Use changed from Education to Entertainment.')).toBe(
      'Your recorded main purpose of use changed from Education to Entertainment.',
    )
  })

  it('lower-cases a label that is not at the start of the sentence', () => {
    expect(humanizeInsight('Note that Sleep_Hours_Per_Night decreased by 2.00.')).toBe(
      'Note that sleep decreased by 2.00.',
    )
  })
})
