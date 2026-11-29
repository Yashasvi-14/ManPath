/**
 * Hand-written TypeScript contracts for the frozen ManPath backend.
 *
 * Source of truth: backend/app/schemas/*.py (branch feature/mvp-stabilization).
 * `npm run gen:types` generates ./generated/schema.d.ts from the live OpenAPI
 * document, and ./contract.check.ts fails the type-check if these drift from it.
 * Dates are ISO-8601 strings exactly as the backend serialises them.
 */

export type Uuid = string
export type IsoDateTime = string

/* ───────────────────────── Assessment input ───────────────────────── */

export const STRESS_LEVELS = ['Low', 'Medium', 'High', 'Very High'] as const
export const GENDERS = ['Female', 'Male'] as const
export const ACADEMIC_LEVELS = ['Graduate', 'High School', 'Undergraduate'] as const
export const PLATFORMS = [
  'Facebook',
  'Instagram',
  'KakaoTalk',
  'LINE',
  'LinkedIn',
  'Snapchat',
  'TikTok',
  'Twitter',
  'VKontakte',
  'WeChat',
  'WhatsApp',
  'YouTube',
] as const
export const PURPOSES = ['Education', 'Entertainment', 'Networking', 'News'] as const

export type StressLevel = (typeof STRESS_LEVELS)[number]
export type Gender = (typeof GENDERS)[number]
export type AcademicLevel = (typeof ACADEMIC_LEVELS)[number]
export type Platform = (typeof PLATFORMS)[number]
export type Purpose = (typeof PURPOSES)[number]

/** POST /predict and POST /predict/simulate request body (extra fields are rejected). */
export interface PredictionRequest {
  Study_Hours: number // >= 0
  Age: number // > 0
  Avg_Daily_Usage_Hours: number // >= 0
  Daily_Unlocks: number // integer >= 0
  Physical_Activity_Hours: number // >= 0
  Sleep_Hours_Per_Night: number // >= 0
  Stress_Level: StressLevel
  Gender: Gender
  Academic_Level: AcademicLevel
  Most_Used_Platform: Platform
  Purpose_Of_Use: Purpose
  Country: string // 1–100 characters, trimmed
}

export type InputFeature = keyof PredictionRequest

/** Numeric inputs that the analytics API tracks over time. */
export const HABIT_FEATURES = [
  'Study_Hours',
  'Avg_Daily_Usage_Hours',
  'Sleep_Hours_Per_Night',
  'Physical_Activity_Hours',
  'Daily_Unlocks',
] as const satisfies readonly InputFeature[]

export const CATEGORICAL_FEATURES = [
  'Stress_Level',
  'Most_Used_Platform',
  'Purpose_Of_Use',
] as const satisfies readonly InputFeature[]

/* ───────────────────────── Predictions ───────────────────────── */

/**
 * `feature` is a model input name, with one exception: the country input is
 * reported as `Grouped_country` (countries outside the model's top list are
 * grouped as "Other"). Contributions are SHAP values in score points, one per
 * input feature (one-hot columns already aggregated), sorted by absolute size.
 * They sum to `predicted_score − baseline_score`.
 */
export interface FeatureContribution {
  feature: string
  contribution: number
}

export interface PredictionResponse {
  predicted_score: number // rounded to 4 decimals by the backend
  baseline_score: number // unrounded
  feature_contributions: FeatureContribution[]
  model: string
}

/**
 * `score_difference` is simulated score minus the model's *baseline* (the
 * average prediction), not minus the user's own latest score. No SHAP
 * contributions are returned for simulations.
 */
export interface SimulationResponse {
  hypothetical: boolean
  predicted_score: number
  baseline_score: number
  score_difference: number
  interpretation: string
  model: string
}

/* ───────────────────────── Assessments ───────────────────────── */

export interface AssessmentExplanation {
  predicted_score: number
  baseline_score: number
  feature_contributions: FeatureContribution[]
}

export interface AssessmentResponse {
  id: Uuid
  /**
   * The backend types this as an untyped dict. In practice it is the saved
   * PredictionRequest, but consumers must tolerate missing keys.
   */
  input_data: Partial<PredictionRequest>
  predicted_score: number
  model_version: string
  created_at: IsoDateTime
  /** Null for assessments saved before explanations were stored. */
  explanation: AssessmentExplanation | null
}

export interface AssessmentListResponse {
  assessments: AssessmentResponse[]
  total: number
  skip: number
  limit: number
}

/* ───────────────────────── Analytics ───────────────────────── */

export interface AnalyticsSummary {
  total_assessments: number
  latest_score: number | null
  previous_score: number | null
  score_difference: number | null
}

export interface ScoreHistoryItem {
  date: IsoDateTime
  score: number
}

export interface HabitDataPoint {
  date: IsoDateTime
  value: number
}

export interface HabitTrend {
  feature: string
  history: HabitDataPoint[]
}

export interface CategoryCount {
  category: string
  count: number
  percentage: number // 0–100, two decimals
}

export interface CategoricalDataPoint {
  date: IsoDateTime
  value: string
}

export interface CategoricalTrend {
  feature: string
  distribution: CategoryCount[]
  history: CategoricalDataPoint[]
}

/** Derived from the latest assessment's inputs; there is no separate profile record. */
export interface UserProfile {
  age: number | null
  gender: string | null
  academic_level: string | null
  country: string | null
}

export interface AnalyticsOverviewResponse {
  summary: AnalyticsSummary
  profile: UserProfile
  score_history: ScoreHistoryItem[] // chronological, oldest first
  habit_trends: HabitTrend[]
  categorical_trends: CategoricalTrend[]
  latest_explanation: AssessmentExplanation | null
  insights: string[] // empty until there are two assessments
}

/* ───────────────────────── Auth ───────────────────────── */

export interface RegisterRequest {
  email: string
  password: string // 12–128 characters
  full_name: string // 2–150 characters
}

export interface MessageResponse {
  message: string
}

/** Public server settings (GET /auth/config). */
export interface AuthConfigResponse {
  email_verification_required: boolean
}

export interface TokenResponse {
  access_token: string
  refresh_token: string
  token_type: string
}

/* ───────────────────────── Chat ───────────────────────── */

export type ChatRole = 'user' | 'assistant' | (string & {})

export interface Conversation {
  id: Uuid
  title: string
  created_at: IsoDateTime
  updated_at: IsoDateTime
}

export interface ChatMessage {
  id: Uuid
  conversation_id: Uuid
  role: ChatRole
  content: string
  created_at: IsoDateTime
}

export interface ChatMessageRequest {
  content: string // 1–10,000 characters
}

/* ───────────────────────── Errors ───────────────────────── */

export interface ValidationIssue {
  loc: (string | number)[]
  msg: string
  type: string
}

/** FastAPI error body: a string for HTTPException, a list for request validation. */
export interface ApiErrorBody {
  detail?: string | ValidationIssue[]
}
