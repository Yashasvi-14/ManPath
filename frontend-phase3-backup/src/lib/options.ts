/**
 * Country choices for the assessment form.
 *
 * Mirrors ml/artifacts/country_groups.json (`top_countries`), because the
 * backend does not expose it. The model matches country names exactly and
 * groups everything else as "Other", so offering exactly this list gives the
 * same result as free text without silent mismatches ("United States" would
 * be grouped as Other, "USA" would not). A test fails if the two drift apart.
 */
export const COUNTRY_OPTIONS = [
  'India',
  'USA',
  'Canada',
  'Australia',
  'UK',
  'Germany',
  'Mexico',
  'Turkey',
  'France',
  'Spain',
  'Other',
] as const

export type CountryOption = (typeof COUNTRY_OPTIONS)[number]

export function countryLabel(country: string): string {
  return country === 'Other' ? 'Other country' : country
}
