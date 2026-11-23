/** What to say when the backend returned no insights: still waiting for data, or genuinely nothing changed. */
export function emptyInsightsMessage(totalAssessments: number): string {
  return totalAssessments < 2
    ? "Observations about what changed between assessments appear here once you've completed two."
    : 'Nothing changed between your last two assessments.'
}
