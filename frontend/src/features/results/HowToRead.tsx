import { formatNumber } from '@/lib/format'

interface HowToReadProps {
  predictedScore: number
  baselineScore: number | null
}

/** Plain-language guide to the numbers above it, using this result's real values. */
export function HowToRead({ predictedScore, baselineScore }: HowToReadProps) {
  return (
    <div className="space-y-3 text-ink-soft">
      <p>
        <strong className="font-medium text-ink">The baseline</strong> is the typical estimate the model gives
        before it looks at your answers.
        <strong className="font-medium text-ink"> Each factor</strong> then nudges the estimate up or down from that
        starting point, and the numbers show by how many score points.
      </p>
      {baselineScore !== null ? (
        <p className="rounded-control bg-sunken px-3.5 py-3 tabular-nums">
          {formatNumber(baselineScore, 2)} baseline {predictedScore - baselineScore < 0 ? '\u2212' : '+'}{' '}
          {formatNumber(Math.abs(predictedScore - baselineScore), 2)} from your answers ={' '}
          {formatNumber(predictedScore, 2)} estimate
        </p>
      ) : null}
      <p>
        These are patterns the model found in data from many students. They describe how the estimate was
        calculated, not what is causing anything in your life, and a small number doesn't mean a factor is
        unimportant to you.
      </p>
    </div>
  )
}
