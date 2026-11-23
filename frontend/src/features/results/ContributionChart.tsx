import { useState } from 'react'
import { ArrowLeft, ArrowRight, ChevronDown } from 'lucide-react'
import type { FeatureContribution, PredictionRequest } from '@/api/types'
import { formatFeatureValue, featureLabel } from '@/lib/features'
import { countryLabel } from '@/lib/options'
import { formatNumber, formatSigned } from '@/lib/format'
import { cn } from '@/lib/cn'

const VISIBLE_BY_DEFAULT = 6
const NEGLIGIBLE = 0.005

interface ContributionChartProps {
  contributions: FeatureContribution[]
  /** The answers behind the estimate, shown beside each factor. */
  inputs: Partial<PredictionRequest> | null
}

/** The model reports the country input as `Grouped_country`; the answer lives under `Country`. */
function answerFor(feature: string, inputs: Partial<PredictionRequest> | null): string | null {
  if (!inputs) return null
  const key = feature === 'Grouped_country' ? 'Country' : feature
  const value = (inputs as Record<string, string | number | undefined>)[key]
  if (value === undefined) return null
  return key === 'Country' && typeof value === 'string' ? countryLabel(value) : formatFeatureValue(key, value)
}

function effectSentence(label: string, value: number): string {
  if (Math.abs(value) < NEGLIGIBLE) return `${label}: almost no effect on your estimate.`
  const points = formatNumber(Math.abs(value), 2)
  return `${label}: ${value > 0 ? 'raises' : 'lowers'} your estimate by ${points} points.`
}

/**
 * Factor-by-factor breakdown of how the model moved the estimate away from the
 * baseline. Bars share one scale (the largest contribution, even among hidden
 * rows) so expanding the list never rescales what is already visible.
 */
export function ContributionChart({ contributions, inputs }: ContributionChartProps) {
  const [expanded, setExpanded] = useState(false)

  const sorted = [...contributions].sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution))
  const largest = Math.max(...sorted.map((c) => Math.abs(c.contribution)), Number.EPSILON)
  const visible = expanded ? sorted : sorted.slice(0, VISIBLE_BY_DEFAULT)
  const hiddenCount = sorted.length - visible.length

  return (
    <div>
      {/* Direction legend: full width on phones, aligned to the bar column from `sm` up. */}
      <div className="mb-3 grid text-xs font-medium sm:grid-cols-[13rem_1fr_4.5rem] sm:gap-x-4" aria-hidden>
        <span className="hidden sm:block" />
        <span className="flex justify-between">
          <span className="inline-flex items-center gap-1 text-lower">
            <ArrowLeft className="size-3" /> Lowers the estimate
          </span>
          <span className="inline-flex items-center gap-1 text-raise">
            Raises the estimate <ArrowRight className="size-3" />
          </span>
        </span>
        <span className="hidden sm:block" />
      </div>

      <ol className="divide-y divide-line">
        {visible.map(({ feature, contribution }) => {
          const label = featureLabel(feature)
          const answer = answerFor(feature, inputs)
          const negligible = Math.abs(contribution) < NEGLIGIBLE
          const halfWidth = (Math.abs(contribution) / largest) * 50
          const raises = contribution > 0

          return (
            <li
              key={feature}
              className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 py-3 sm:grid-cols-[13rem_1fr_4.5rem]"
            >
              <span className="sr-only">{effectSentence(label, contribution)}</span>

              <div aria-hidden className="min-w-0">
                <p className="truncate font-medium text-ink">{label}</p>
                {answer ? <p className="truncate text-sm text-ink-faint">{answer}</p> : null}
              </div>

              <p
                aria-hidden
                className={cn(
                  'text-right font-medium tabular-nums sm:order-3',
                  negligible ? 'text-ink-faint' : raises ? 'text-raise' : 'text-lower',
                )}
              >
                {formatSigned(contribution, 2)}
              </p>

              <div aria-hidden className="relative col-span-2 h-5 sm:order-2 sm:col-span-1">
                <div className="absolute inset-y-0 left-1/2 w-px bg-line-strong" />
                {negligible ? null : (
                  <div
                    className={cn('absolute inset-y-1 rounded-sm', raises ? 'bg-raise' : 'bg-lower')}
                    style={raises ? { left: '50%', width: `${halfWidth}%` } : { right: '50%', width: `${halfWidth}%` }}
                  />
                )}
              </div>
            </li>
          )
        })}
      </ol>

      {sorted.length > VISIBLE_BY_DEFAULT ? (
        <button
          type="button"
          onClick={() => setExpanded((open) => !open)}
          aria-expanded={expanded}
          className="mt-3 inline-flex items-center gap-1.5 rounded-control px-1 py-1 text-sm font-medium text-accent-ink hover:underline"
        >
          <ChevronDown aria-hidden className={cn('size-4 transition-transform', expanded && 'rotate-180')} />
          {expanded ? 'Show fewer factors' : `Show ${hiddenCount} more ${hiddenCount === 1 ? 'factor' : 'factors'}`}
        </button>
      ) : null}
    </div>
  )
}
