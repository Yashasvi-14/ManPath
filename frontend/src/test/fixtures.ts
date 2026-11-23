/**
 * Test-only builders shaped like real backend responses. They exist so tests can
 * stand in for the network; nothing in the application imports this file.
 */
import type {
  AnalyticsOverviewResponse,
  AssessmentResponse,
  FeatureContribution,
  PredictionRequest,
  PredictionResponse,
} from '@/api/types'

export const REQUEST: PredictionRequest = {
  Study_Hours: 4,
  Age: 20,
  Avg_Daily_Usage_Hours: 4,
  Daily_Unlocks: 60,
  Physical_Activity_Hours: 1,
  Sleep_Hours_Per_Night: 7,
  Stress_Level: 'Medium',
  Gender: 'Female',
  Academic_Level: 'Undergraduate',
  Most_Used_Platform: 'Instagram',
  Purpose_Of_Use: 'Entertainment',
  Country: 'India',
}

/** Twelve contributions, sorted by magnitude, summing to predicted − baseline (as the real model's do). */
export const CONTRIBUTIONS: FeatureContribution[] = [
  { feature: 'Daily_Unlocks', contribution: 0.254 },
  { feature: 'Avg_Daily_Usage_Hours', contribution: 0.2162 },
  { feature: 'Most_Used_Platform', contribution: -0.1881 },
  { feature: 'Sleep_Hours_Per_Night', contribution: -0.1757 },
  { feature: 'Grouped_country', contribution: 0.1012 },
  { feature: 'Purpose_Of_Use', contribution: -0.0766 },
  { feature: 'Physical_Activity_Hours', contribution: -0.0351 },
  { feature: 'Gender', contribution: 0.0163 },
  { feature: 'Stress_Level', contribution: 0.011 },
  { feature: 'Study_Hours', contribution: 0.0108 },
  { feature: 'Academic_Level', contribution: -0.0068 },
  { feature: 'Age', contribution: -0.0036 },
]

export function prediction(overrides: Partial<PredictionResponse> = {}): PredictionResponse {
  return {
    predicted_score: 6.339,
    baseline_score: 6.215236857142859,
    feature_contributions: CONTRIBUTIONS,
    model: 'RandomForestRegressor',
    ...overrides,
  }
}

export function assessment(overrides: Partial<AssessmentResponse> = {}): AssessmentResponse {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    input_data: REQUEST,
    predicted_score: 6.339,
    model_version: 'v1',
    created_at: '2026-11-18T09:30:00Z',
    explanation: {
      predicted_score: 6.339,
      baseline_score: 6.215236857142859,
      feature_contributions: CONTRIBUTIONS,
    },
    ...overrides,
  }
}

export function emptyOverview(): AnalyticsOverviewResponse {
  return {
    summary: { total_assessments: 0, latest_score: null, previous_score: null, score_difference: null },
    profile: { age: null, gender: null, academic_level: null, country: null },
    score_history: [],
    habit_trends: [],
    categorical_trends: [],
    latest_explanation: null,
    insights: [],
  }
}

export function overview(overrides: Partial<AnalyticsOverviewResponse> = {}): AnalyticsOverviewResponse {
  return {
    summary: { total_assessments: 2, latest_score: 6.339, previous_score: 6.2, score_difference: 0.139 },
    profile: { age: 20, gender: 'Female', academic_level: 'Undergraduate', country: 'India' },
    score_history: [
      { date: '2026-11-10T09:00:00Z', score: 6.2 },
      { date: '2026-11-18T09:30:00Z', score: 6.339 },
    ],
    habit_trends: [
      { feature: 'Study_Hours', history: [{ date: '2026-11-10T09:00:00Z', value: 3 }, { date: '2026-11-18T09:30:00Z', value: 4 }] },
      { feature: 'Avg_Daily_Usage_Hours', history: [{ date: '2026-11-10T09:00:00Z', value: 5 }, { date: '2026-11-18T09:30:00Z', value: 4 }] },
      { feature: 'Sleep_Hours_Per_Night', history: [{ date: '2026-11-10T09:00:00Z', value: 7 }, { date: '2026-11-18T09:30:00Z', value: 7 }] },
      { feature: 'Physical_Activity_Hours', history: [{ date: '2026-11-18T09:30:00Z', value: 1 }] },
      { feature: 'Daily_Unlocks', history: [{ date: '2026-11-10T09:00:00Z', value: 80 }, { date: '2026-11-18T09:30:00Z', value: 60 }] },
    ],
    categorical_trends: [],
    latest_explanation: {
      predicted_score: 6.339,
      baseline_score: 6.215236857142859,
      feature_contributions: CONTRIBUTIONS,
    },
    insights: ['Study_Hours increased by 1.00 between your last two assessments.'],
    ...overrides,
  }
}

/** `count` assessments, newest first, one day apart, with scores 6.00, 6.10, 6.20 … counting up toward the newest. */
export function assessmentSeries(count: number): AssessmentResponse[] {
  return Array.from({ length: count }, (_, i) => {
    const age = count - 1 - i // 0 = oldest
    const score = 6 + age * 0.1
    return assessment({
      id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
      predicted_score: score,
      created_at: new Date(Date.UTC(2026, 10, 1 + age, 9, 0)).toISOString(),
      explanation: { predicted_score: score, baseline_score: 6.2152, feature_contributions: CONTRIBUTIONS },
    })
  })
}
