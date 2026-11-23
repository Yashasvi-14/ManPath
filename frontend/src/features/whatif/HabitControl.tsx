import { RotateCcw } from 'lucide-react'
import { Field } from '@/components/ui/Field'
import { Input } from '@/components/ui/Input'
import { HOURS_PER_DAY_MAX } from '@/features/assessment/schema'
import { featureLabel, featureUnit } from '@/lib/features'

interface HabitControlProps {
  feature: string
  value: string
  original: string
  error?: string
  slider: boolean
  changed: boolean
  onChange: (value: string) => void
  onReset: () => void
}

/** A number the person can type or (for hours) drag, with the original shown so any change is visible. */
export function HabitControl({ feature, value, original, error, slider, changed, onChange, onReset }: HabitControlProps) {
  const label = featureLabel(feature)
  const unit = featureUnit(feature)
  const numeric = Number(value.replace(',', '.'))
  const sliderValue = Number.isFinite(numeric) ? Math.min(HOURS_PER_DAY_MAX, Math.max(0, numeric)) : 0

  return (
    <div>
      <Field label={label} error={error}>
        {(control) => (
          <div className="flex items-center gap-4">
            {slider ? (
              <input
                type="range"
                min={0}
                max={HOURS_PER_DAY_MAX}
                step={0.5}
                value={sliderValue}
                onChange={(event) => onChange(event.target.value)}
                aria-label={`${label}, slider`}
                aria-valuetext={`${sliderValue} hours`}
                className="h-2 min-w-0 flex-1 cursor-pointer accent-accent"
              />
            ) : (
              <span className="flex-1" />
            )}
            <Input
              {...control}
              value={value}
              onChange={(event) => onChange(event.target.value)}
              unit={unit}
              inputMode={feature === 'Daily_Unlocks' ? 'numeric' : 'decimal'}
              autoComplete="off"
              className="w-40"
            />
          </div>
        )}
      </Field>
      <div className="mt-1.5 flex min-h-6 items-center justify-between gap-3 text-sm">
        <span className="text-ink-faint">
          Latest assessment: {original}
          {unit ? ` ${unit}` : ''}
        </span>
        {changed ? (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1 rounded-control px-1.5 py-0.5 font-medium text-accent-ink hover:bg-accent-soft"
          >
            <RotateCcw aria-hidden className="size-3" />
            Reset{' '}
            <span className="sr-only">{label}</span>
          </button>
        ) : null}
      </div>
    </div>
  )
}
