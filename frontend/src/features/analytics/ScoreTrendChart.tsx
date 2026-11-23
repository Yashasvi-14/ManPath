import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { ScoreHistoryItem } from '@/api/types'
import { formatScore, scoreAxisDomain } from '@/config/score'
import { formatDateTime, formatNumber, formatShortDate } from '@/lib/format'

interface ScoreTrendChartProps {
  history: ScoreHistoryItem[]
  height?: number
  /** The model baseline, drawn as a dashed reference line when known. */
  baseline?: number | null
}

interface Point {
  index: number
  score: number
  date: string
}

/** Scores over time, exactly as the backend returned them. Axes fit the data unless a scale is configured. */
export function ScoreTrendChart({ history, height = 220, baseline = null }: ScoreTrendChartProps) {
  const data: Point[] = history.map((item, index) => ({ index, score: item.score, date: item.date }))
  const dateAt = (index: number) => data[index]?.date
  // Several assessments on one day would repeat the same label; show it once, at the first.
  const tickLabel = (index: number) => {
    const date = dateAt(index)
    if (!date) return ''
    const previous = dateAt(index - 1)
    return previous && formatShortDate(previous) === formatShortDate(date) ? '' : formatShortDate(date)
  }

  return (
    <figure className="m-0">
      <div style={{ height }} aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--line)" />
            <XAxis
              dataKey="index"
              tickLine={false}
              axisLine={{ stroke: 'var(--line-strong)' }}
              tick={{ fill: 'var(--ink-faint)', fontSize: 12 }}
              tickFormatter={tickLabel}
              interval="preserveStartEnd"
              padding={{ left: 12, right: 12 }}
            />
            <YAxis
              width={36}
              tickLine={false}
              axisLine={false}
              tick={{ fill: 'var(--ink-faint)', fontSize: 12 }}
              domain={scoreAxisDomain()}
              allowDecimals={false}
              tickFormatter={(value: number) => formatNumber(value, 0)}
            />
            <Tooltip
              cursor={{ stroke: 'var(--line-strong)' }}
              contentStyle={{
                background: 'var(--surface)',
                border: '1px solid var(--line)',
                borderRadius: 8,
                color: 'var(--ink)',
                fontSize: 13,
              }}
              labelFormatter={(index) => {
                const date = dateAt(Number(index))
                return date ? formatDateTime(date) : ''
              }}
              formatter={(value) => [formatScore(Number(value)), 'Score']}
            />
            {baseline !== null ? (
              <ReferenceLine
                y={baseline}
                ifOverflow="extendDomain"
                stroke="var(--ink-faint)"
                strokeDasharray="4 4"
                label={{ value: 'Baseline', position: 'insideTopRight', fill: 'var(--ink-faint)', fontSize: 12 }}
              />
            ) : null}
            <Line
              type="linear"
              dataKey="score"
              stroke="var(--accent)"
              strokeWidth={2}
              dot={{ r: 3.5, fill: 'var(--accent)', stroke: 'var(--surface)', strokeWidth: 2 }}
              activeDot={{ r: 5 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* The same data as a table, for screen readers. */}
      <table className="sr-only">
        <caption>Estimated score by assessment date</caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Score</th>
          </tr>
        </thead>
        <tbody>
          {data.map((point) => (
            <tr key={point.index}>
              <td>{formatDateTime(point.date)}</td>
              <td>{formatScore(point.score)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}
