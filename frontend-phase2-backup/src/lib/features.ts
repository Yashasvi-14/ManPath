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

const INSIGHT_TOKENS = Object.keys(FEATURE_META)
  .filter((key) => key.includes('_'))
  .sort((a, b) => b.length - a.length)
const INSIGHT_PATTERN = new RegExp(`\\b(${INSIGHT_TOKENS.join('|')})\\b`, 'g')

/**
 * Backend insights are English sentences that embed raw feature keys, e.g.
 * "Study_Hours increased by 1.00 between your last two assessments." Only the
 * exact keys are replaced; the rest of the sentence is shown as written.
 */
export function humanizeInsight(text: string): string {
  return text.replace(INSIGHT_PATTERN, (key, _group, offset: number) => {
    const label = featureLabel(key)
    return offset === 0 ? label : label.charAt(0).toLowerCase() + label.slice(1)
  })
}
