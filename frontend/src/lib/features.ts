import { formatTrimmed } from '@/lib/format'

/**
 * Human-readable names for the model's feature keys.
 *
 * The backend returns raw keys (`Avg_Daily_Usage_Hours`, `Grouped_country`).
 * This is the only place those are translated for display, so wording stays
 * consistent between the assessment form, charts and explanations.
 */

interface FeatureMeta {
  label: string
  unit?: string
}

export const FEATURE_META: Record<string, FeatureMeta> = {
  Study_Hours: { label: 'Study time', unit: 'h per day' },
  Age: { label: 'Age', unit: 'years' },
  Avg_Daily_Usage_Hours: { label: 'Social media time', unit: 'h per day' },
  Daily_Unlocks: { label: 'Phone unlocks', unit: 'per day' },
  Physical_Activity_Hours: { label: 'Physical activity', unit: 'h per day' },
  Sleep_Hours_Per_Night: { label: 'Sleep', unit: 'h per night' },
  Stress_Level: { label: 'Stress level' },
  Gender: { label: 'Gender' },
  Academic_Level: { label: 'Academic level' },
  Most_Used_Platform: { label: 'Most used platform' },
  Purpose_Of_Use: { label: 'Main purpose of use' },
  Country: { label: 'Country' },
  // The model reports the country input under this name.
  Grouped_country: { label: 'Country' },
}

function fallbackLabel(key: string): string {
  const spaced = key.replace(/_/g, ' ').trim().toLowerCase()
  return spaced.charAt(0).toUpperCase() + spaced.slice(1)
}

export function featureLabel(key: string): string {
  return FEATURE_META[key]?.label ?? fallbackLabel(key)
}

export function featureUnit(key: string): string | undefined {
  return FEATURE_META[key]?.unit
}

// The backend writes feature names two ways: raw keys ("Sleep_Hours_Per_Night") and
// title-cased phrases ("Most Used Platform", "Purpose Of Use"). Both map to one label.
const INSIGHT_FORMS = Object.keys(FEATURE_META)
  .filter((key) => key.includes('_'))
  .flatMap((key) => [key, key.replace(/_/g, ' ')])
  .sort((a, b) => b.length - a.length)
const INSIGHT_PATTERN = new RegExp(`\\b(${INSIGHT_FORMS.join('|')})\\b`, 'g')

/**
 * Backend insights are English sentences that embed raw feature keys, e.g.
 * "Study_Hours increased by 1.00 between your last two assessments." Only the
 * exact names are replaced; the rest of the sentence is shown as written.
 */
export function humanizeInsight(text: string): string {
  return text.replace(INSIGHT_PATTERN, (match, _group, offset: number) => {
    const label = featureLabel(match.replace(/ /g, '_'))
    return offset === 0 ? label : label.charAt(0).toLowerCase() + label.slice(1)
  })
}

/** "7 h per night", "60 per day", "Medium": a saved or submitted input, for display. */
export function formatFeatureValue(key: string, value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'number') {
    const unit = featureUnit(key)
    return unit ? `${formatTrimmed(value)} ${unit}` : formatTrimmed(value)
  }
  return value
}
