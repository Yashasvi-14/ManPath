/**
 * Compile-time contract check. Nothing here runs; `tsc` fails if the
 * hand-written types in ./types.ts drift from the backend's OpenAPI schema
 * (regenerate it with `npm run gen:types`).
 *
 *  - Request bodies must match exactly, so a form's output is always a valid request.
 *  - Response types may be *stricter* than the schema (e.g. fields the server
 *    always sends but declares with a default), never looser or different.
 */
import type { components } from '@/api/generated/schema'
import type * as T from '@/api/types'

type S = components['schemas']

type Extends<A, B> = [A] extends [B] ? true : false
type Equal<A, B> = Extends<A, B> extends true ? Extends<B, A> : false
type Assert<_Condition extends true> = true

export type ContractChecks = [
  // Requests: exact.
  Assert<Equal<T.AuthConfigResponse, S['AuthConfigResponse']>>,
  Assert<Equal<T.PredictionRequest, S['PredictionRequest']>>,
  Assert<Equal<T.RegisterRequest, S['RegisterRequest']>>,
  Assert<Equal<T.ChatMessageRequest, S['ChatMessageRequest']>>,

  // Responses: ours must be assignable to the backend's declaration.
  Assert<Extends<T.PredictionResponse, S['PredictionResponse']>>,
  Assert<Extends<T.SimulationResponse, S['SimulationResponse']>>,
  Assert<Extends<T.FeatureContribution, S['FeatureContribution']>>,
  Assert<Extends<T.AssessmentExplanation, S['AssessmentExplanation']>>,
  Assert<Extends<T.AssessmentResponse, S['AssessmentResponse']>>,
  Assert<Extends<T.AssessmentListResponse, S['AssessmentListResponse']>>,
  Assert<Extends<T.AnalyticsSummary, S['AnalyticsSummary']>>,
  Assert<Extends<T.ScoreHistoryItem, S['ScoreHistoryItem']>>,
  Assert<Extends<T.HabitTrend, S['HabitTrend']>>,
  Assert<Extends<T.CategoricalTrend, S['CategoricalTrend']>>,
  Assert<Extends<T.CategoryCount, S['CategoryCount']>>,
  Assert<Extends<T.UserProfile, S['UserProfile']>>,
  Assert<Extends<T.AnalyticsOverviewResponse, S['AnalyticsOverviewResponse']>>,
  Assert<Extends<T.TokenResponse, S['LoginResponse']>>,
  Assert<Extends<T.MessageResponse, S['RegisterResponse']>>,
  Assert<Extends<T.Conversation, S['ConversationResponse']>>,
  Assert<Extends<T.ChatMessage, S['ChatMessageResponse']>>,

  // And the reverse for shapes where nothing is optional on the server side.
  Assert<Equal<T.FeatureContribution, S['FeatureContribution']>>,
  Assert<Equal<T.AnalyticsSummary, S['AnalyticsSummary']>>,
  Assert<Equal<T.ScoreHistoryItem, S['ScoreHistoryItem']>>,
  Assert<Equal<T.CategoryCount, S['CategoryCount']>>,
]
