import { STRESS_LEVELS, type CategoricalTrend } from '@/api/types'
import { Card } from '@/components/ui/Card'
import { featureLabel } from '@/lib/features'
import { formatPercent, formatShortDate } from '@/lib/format'

const RECENT = 8

/** Stress has a natural order; other categories are listed by how often they occur. */
function orderedDistribution(trend: CategoricalTrend) {
  const rows = [...trend.distribution]
  if (trend.feature === 'Stress_Level') {
    const rank = (category: string) => {
      const index = (STRESS_LEVELS as readonly string[]).indexOf(category)
      return index === -1 ? STRESS_LEVELS.length : index
    }
    return rows.sort((a, b) => rank(a.category) - rank(b.category))
  }
  return rows.sort((a, b) => b.count - a.count || a.category.localeCompare(b.category))
}

export function CategoryCard({ trend }: { trend: CategoricalTrend }) {
  const label = featureLabel(trend.feature)
  const recent = trend.history.slice(-RECENT)

  return (
    <Card className="p-4 sm:p-5">
      <h3 className="font-medium text-ink">{label}</h3>

      <ul aria-label={`${label} across all assessments`} className="mt-3 space-y-2.5">
        {orderedDistribution(trend).map((row) => (
          <li key={row.category}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="text-ink">{row.category}</span>
              <span className="tabular-nums text-ink-soft">
                {row.count} · {formatPercent(row.percentage)}
              </span>
            </div>
            <div aria-hidden className="mt-1 h-1.5 overflow-hidden rounded-full bg-sunken">
              <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, Math.max(0, row.percentage))}%` }} />
            </div>
          </li>
        ))}
      </ul>

      {recent.length > 1 ? (
        <div className="mt-4 border-t border-line pt-3">
          <p className="mb-2 text-xs text-ink-faint">
            Most recent {recent.length}, oldest first
          </p>
          <ol className="flex flex-wrap gap-1.5">
            {recent.map((point, index) => (
              <li key={`${point.date}-${index}`} className="rounded-control bg-sunken px-2 py-1 text-xs text-ink-soft">
                {point.value}
                <span className="sr-only">, {formatShortDate(point.date)}</span>
              </li>
            ))}
          </ol>
        </div>
      ) : null}
    </Card>
  )
}
