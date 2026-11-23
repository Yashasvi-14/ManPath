import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { HabitTrend } from '@/api/types'
import { Card } from '@/components/ui/Card'
import { featureLabel, featureUnit, formatFeatureValue } from '@/lib/features'
import { formatDateTime, formatShortDate, formatSignedTrimmed, formatTrimmed } from '@/lib/format'

function changeText(feature: string, change: number): string {
  if (change === 0) return 'No change since last time'
  const unit = featureUnit(feature)?.startsWith('h') ? ' h' : ''
  return `${formatSignedTrimmed(change)}${unit} since last time`
}

/**
 * One habit over time. Each habit gets its own scale: hours and phone unlocks can't share an axis,
 * and a habit that never changes would otherwise look like noise next to one that does.
 */
export function HabitTrendCard({ trend }: { trend: HabitTrend }) {
  const { feature, history } = trend
  const label = featureLabel(feature)
  const latest = history.at(-1)
  const previous = history.at(-2)
  const values = history.map((point) => point.value)
  const data = history.map((point, index) => ({ index, value: point.value, date: point.date }))

  const low = Math.min(...values)
  const high = Math.max(...values)
  const pad = Math.max((high - low) * 0.25, 0.5)

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-medium text-ink">{label}</h3>
        {latest ? <p className="font-medium tabular-nums text-ink">{formatFeatureValue(feature, latest.value)}</p> : null}
      </div>
      {latest && previous ? (
        <p className="mt-0.5 text-right text-xs tabular-nums text-ink-faint">{changeText(feature, latest.value - previous.value)}</p>
      ) : null}

      {history.length >= 2 ? (
        <figure className="m-0 mt-3">
          <div className="h-24" aria-hidden>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data} margin={{ top: 6, right: 8, bottom: 2, left: 8 }}>
                <XAxis dataKey="index" hide />
                <YAxis hide domain={[Math.max(0, low - pad), high + pad]} />
                <Tooltip
                  cursor={{ stroke: 'var(--line-strong)' }}
                  contentStyle={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 8, color: 'var(--ink)', fontSize: 13 }}
                  labelFormatter={(index) => {
                    const date = data[Number(index)]?.date
                    return date ? formatDateTime(date) : ''
                  }}
                  formatter={(value) => [formatFeatureValue(feature, Number(value)), label]}
                />
                <Line type="linear" dataKey="value" stroke="var(--accent)" strokeWidth={2} isAnimationActive={false}
                  dot={{ r: 2.5, fill: 'var(--accent)', stroke: 'var(--surface)', strokeWidth: 1.5 }} activeDot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <table className="sr-only">
            <caption>{label} by assessment date</caption>
            <thead><tr><th scope="col">Date</th><th scope="col">{label}</th></tr></thead>
            <tbody>
              {data.map((point) => (
                <tr key={point.index}>
                  <td>{formatShortDate(point.date)}</td>
                  <td>{formatTrimmed(point.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </figure>
      ) : (
        <p className="mt-3 text-sm text-ink-soft">A trend needs at least two assessments.</p>
      )}
    </Card>
  )
}
