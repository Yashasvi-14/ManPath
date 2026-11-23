import { Pencil } from 'lucide-react'
import type { InputFeature, PredictionRequest } from '@/api/types'
import { ASSESSMENT_STEPS } from '@/features/assessment/schema'
import { formatFeatureValue, featureLabel } from '@/lib/features'
import { countryLabel } from '@/lib/options'

interface AnswersSummaryProps {
  inputs: Partial<PredictionRequest>
  /** When provided, each group gets an Edit button that jumps to its step. */
  onEditStep?: (stepIndex: number) => void
}

function display(key: InputFeature, value: PredictionRequest[InputFeature] | undefined): string {
  if (key === 'Country' && typeof value === 'string') return countryLabel(value)
  return formatFeatureValue(key, value)
}

export function AnswersSummary({ inputs, onEditStep }: AnswersSummaryProps) {
  return (
    <div className="space-y-6">
      {ASSESSMENT_STEPS.map((step, index) => (
        <section key={step.id} aria-labelledby={`answers-${step.id}`}>
          <div className="mb-2 flex items-center justify-between gap-3">
            <h3 id={`answers-${step.id}`} className="text-sm font-medium text-ink-soft">
              {step.title}
            </h3>
            {onEditStep ? (
              <button
                type="button"
                onClick={() => onEditStep(index)}
                className="inline-flex items-center gap-1.5 rounded-control px-2 py-1 text-sm font-medium text-accent-ink hover:bg-accent-soft"
              >
                <Pencil aria-hidden className="size-3.5" />
                Edit{' '}
                <span className="sr-only">{step.title}</span>
              </button>
            ) : null}
          </div>
          <dl className="divide-y divide-line rounded-control border border-line">
            {step.fields.map((field) => (
              <div key={field} className="flex items-baseline justify-between gap-4 px-3.5 py-2.5">
                <dt className="text-ink-soft">{featureLabel(field)}</dt>
                <dd className="text-right font-medium text-ink">
                  {display(field as InputFeature, inputs[field as InputFeature])}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  )
}
