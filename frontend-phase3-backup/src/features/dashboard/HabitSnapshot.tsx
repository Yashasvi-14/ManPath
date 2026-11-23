import { HABIT_FEATURES, type HabitTrend } from '@/api/types'
import { featureLabel, formatFeatureValue, featureUnit } from '@/lib/features'
import { formatSignedTrimmed } from '@/lib/format'

/** Latest value of each tracked habit and how it moved since the previous assessment. No colour: more or less isn't good or bad by itself. */
export function HabitSnapshot({ trends }: { trends: HabitTrend[] }) {
  const rows = HABIT_FEATURES.flatMap((feature) => {
    const history = trends.find((trend) => trend.feature === feature)?.history ?? []
    const latest = history.at(-1)
    if (!latest) return []
    const previous = history.at(-2)
    return [{ feature, latest: latest.value, change: previous ? latest.value - previous.value : null }]
  })

  if (rows.length === 0) return null

  return (
    <dl className="divide-y divide-line">
      {rows.map(({ feature, latest, change }) => (
        <div key={feature} className="flex items-baseline justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
          <dt className="text-ink-soft">{featureLabel(feature)}</dt>
          <dd className="text-right">
            <span className="font-medium tabular-nums text-ink">{formatFeatureValue(feature, latest)}</span>
            {change !== null ? (
              <span className="block text-xs tabular-nums text-ink-faint">
                {change === 0 ? 'No change' : `${formatSignedTrimmed(change)}${unitSuffix(feature)} since last time`}
              </span>
            ) : null}
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** "h per day" -> " h", so a change reads "+1 h since last time". */
function unitSuffix(feature: string): string {
  const unit = featureUnit(feature)
  return unit?.startsWith('h') ? ' h' : ''
}
