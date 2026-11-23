import type { InputFeature } from '@/api/types'

/**
 * Wording for each question. Labels and units come from lib/features.ts so the
 * form, charts and explanations always agree; this adds the helper text.
 *
 * NOTE: the descriptions assume the model's hour-based inputs are daily
 * averages (per day, or per night for sleep). Confirm against the dataset
 * documentation and adjust here if that is not exact.
 */
export const FIELD_HINTS: Partial<Record<InputFeature, string>> = {
  Country: "Countries the model doesn't list are grouped as Other.",
  Gender: 'The model currently supports these two options.',
  Study_Hours: 'Average hours per day spent studying.',
  Avg_Daily_Usage_Hours: 'Average hours per day spent on social media.',
  Daily_Unlocks: 'How many times you unlock your phone on a typical day.',
  Purpose_Of_Use: 'What you mostly use social media for.',
  Sleep_Hours_Per_Night: 'Average hours of sleep per night.',
  Physical_Activity_Hours: 'Average hours per day of exercise or sport.',
  Stress_Level: 'How stressed you generally feel.',
}
