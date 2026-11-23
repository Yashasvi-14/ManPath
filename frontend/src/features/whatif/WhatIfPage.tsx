import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { FlaskConical, RotateCcw, SlidersHorizontal } from 'lucide-react'
import { ApiError, toErrorMessage } from '@/api/errors'
import { queryKeys } from '@/api/queryKeys'
import { assessmentService } from '@/api/services/assessments'
import { predictionService } from '@/api/services/predictions'
import { PLATFORMS, PURPOSES, STRESS_LEVELS, type AssessmentResponse, type PredictionRequest } from '@/api/types'
import { Disclaimer } from '@/components/feedback/Disclaimer'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { PageHeader } from '@/components/layout/PageHeader'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { buttonStyles } from '@/components/ui/buttonStyles'
import { Callout } from '@/components/ui/Callout'
import { Card } from '@/components/ui/Card'
import { ChoiceGroup } from '@/components/ui/ChoiceGroup'
import { Field } from '@/components/ui/Field'
import { Select } from '@/components/ui/Select'
import { Skeleton } from '@/components/ui/Skeleton'
import { assessmentFormSchema, toFormValues, type AssessmentFormValues } from '@/features/assessment/schema'
import { HabitControl } from '@/features/whatif/HabitControl'
import { describeGap } from '@/features/whatif/describeGap'
import { SimulationResult } from '@/features/whatif/SimulationResult'
import { EDITABLE_FIELDS, FIXED_FIELDS, NUMBER_FIELDS, SLIDER_FIELDS, sameAnswer, type EditableField } from '@/features/whatif/editable'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { formatScore } from '@/config/score'
import { featureLabel, formatFeatureValue } from '@/lib/features'
import { countryLabel } from '@/lib/options'
import { formatDate, formatTrimmed } from '@/lib/format'

const DEBOUNCE_MS = 400

export default function WhatIfPage() {
  const latest = useQuery({
    queryKey: queryKeys.assessments.list(0, 1),
    queryFn: ({ signal }) => assessmentService.list({ limit: 1, signal }),
  })

  const header = (
    <PageHeader
      title="What-if"
      description="Change a few habits and see what the model would estimate. Nothing here is saved to your history."
      actions={<Badge tone="hypothetical"><FlaskConical aria-hidden className="size-3" />Hypothetical</Badge>}
    />
  )

  if (latest.isPending) return <>{header}<WhatIfSkeleton /></>

  if (latest.isError) {
    return (
      <>
        {header}
        <ErrorState title="We couldn't load your latest assessment" message={toErrorMessage(latest.error)} onRetry={() => void latest.refetch()} />
      </>
    )
  }

  const assessment = latest.data.assessments[0]
  if (!assessment) {
    return (
      <>
        {header}
        <EmptyState
          icon={SlidersHorizontal}
          title="Complete an assessment first"
          description="A simulation starts from your latest answers, so there has to be one. Once you have, you can try changing your habits here."
          action={<Link to="/assessment" className={buttonStyles({ size: 'lg' })}>Start your first assessment</Link>}
        />
      </>
    )
  }

  return <>{header}<Workspace assessment={assessment} /></>
}

function Workspace({ assessment }: { assessment: AssessmentResponse }) {
  const initial = useMemo(() => toFormValues(assessment.input_data), [assessment.input_data])
  const originalParsed = useMemo(() => assessmentFormSchema.safeParse(initial), [initial])
  const [values, setValues] = useState<AssessmentFormValues>(initial)

  const parsed = assessmentFormSchema.safeParse(values)
  const changedFields = EDITABLE_FIELDS.filter((field) => !sameAnswer(String(values[field]), String(initial[field])))
  const request = parsed.success && changedFields.length > 0 ? parsed.data : null

  // Simulate once typing pauses; the request is keyed by value so identical inputs never re-fire.
  const requestKey = request ? JSON.stringify(request) : null
  const debouncedKey = useDebouncedValue(requestKey, DEBOUNCE_MS)
  const debouncedRequest = useMemo(() => (debouncedKey ? (JSON.parse(debouncedKey) as PredictionRequest) : null), [debouncedKey])

  const simulation = useQuery({
    queryKey: debouncedRequest ? queryKeys.simulation(debouncedRequest) : ['simulation', 'idle'],
    queryFn: ({ signal }) => predictionService.simulate(debouncedRequest as PredictionRequest, signal),
    enabled: debouncedRequest !== null,
    placeholderData: keepPreviousData,
  })

  if (!originalParsed.success) {
    return (
      <Callout tone="danger">
        Your latest assessment is missing some answers, so a simulation can't start from it. Complete a new assessment
        and try again.
      </Callout>
    )
  }

  const errors: Partial<Record<EditableField, string>> = {}
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const field = issue.path[0] as EditableField
      if ((EDITABLE_FIELDS as readonly string[]).includes(field) && !errors[field]) errors[field] = issue.message
    }
  }

  const set = (field: EditableField, value: string) => setValues((current) => ({ ...current, [field]: value }))
  const reset = (field: EditableField) => set(field, String(initial[field]))
  const resetAll = () => setValues(initial)

  const hasErrors = Object.keys(errors).length > 0
  const result = simulation.data
  const updating = requestKey !== debouncedKey || simulation.isFetching

  return (
    <>
      <p className="-mt-4 mb-8 max-w-2xl text-ink-soft">
        Starting from your latest assessment on {formatDate(assessment.created_at)} ({formatScore(assessment.predicted_score)}).
        Held constant:{' '}
        {FIXED_FIELDS.map((field) =>
          field === 'Country' ? countryLabel(String(initial.Country)) : formatFeatureValue(field, originalParsed.data[field]),
        ).join(' · ')}
        .
      </p>

      {result && request ? <MobileSummary score={result.predicted_score} reference={assessment.predicted_score} /> : null}

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_25rem]">
        <div className="space-y-8">
          <Card className="sm:p-8">
            <div className="mb-6 flex items-center justify-between gap-3">
              <h2 className="text-heading text-ink">Daily habits</h2>
              {changedFields.length > 0 ? (
                <Button variant="ghost" size="sm" onClick={resetAll}>
                  <RotateCcw aria-hidden className="size-3.5" />
                  Reset all
                </Button>
              ) : null}
            </div>
            <div className="space-y-6">
              {NUMBER_FIELDS.map((field) => (
                <HabitControl
                  key={field}
                  feature={field}
                  value={String(values[field])}
                  original={formatTrimmed(originalParsed.data[field])}
                  error={errors[field]}
                  slider={SLIDER_FIELDS.has(field)}
                  changed={changedFields.includes(field)}
                  onChange={(value) => set(field, value)}
                  onReset={() => reset(field)}
                />
              ))}
            </div>
          </Card>

          <Card className="sm:p-8">
            <h2 className="text-heading mb-6 text-ink">Other answers</h2>
            <div className="space-y-6">
              <ChoiceGroup
                legend={featureLabel('Stress_Level')}
                name="Stress_Level"
                value={values.Stress_Level}
                options={STRESS_LEVELS.map((value) => ({ value }))}
                onChange={(value) => set('Stress_Level', value)}
                columns={4}
                hint={`Latest assessment: ${originalParsed.data.Stress_Level}`}
              />
              <Field label={featureLabel('Most_Used_Platform')} hint={`Latest assessment: ${originalParsed.data.Most_Used_Platform}`}>
                {(control) => (
                  <Select {...control} value={values.Most_Used_Platform} onChange={(event) => set('Most_Used_Platform', event.target.value)}>
                    {PLATFORMS.map((platform) => <option key={platform} value={platform}>{platform}</option>)}
                  </Select>
                )}
              </Field>
              <ChoiceGroup
                legend={featureLabel('Purpose_Of_Use')}
                name="Purpose_Of_Use"
                value={values.Purpose_Of_Use}
                options={PURPOSES.map((value) => ({ value }))}
                onChange={(value) => set('Purpose_Of_Use', value)}
                columns={4}
                hint={`Latest assessment: ${originalParsed.data.Purpose_Of_Use}`}
              />
            </div>
          </Card>
        </div>

        <aside aria-label="Simulation result" className="lg:sticky lg:top-8 lg:self-start">
          <ResultPanel
            assessment={assessment}
            originalRequest={originalParsed.data}
            request={debouncedRequest}
            hasChanges={changedFields.length > 0}
            hasErrors={hasErrors}
            result={result}
            updating={updating}
            error={simulation.isError ? simulation.error : null}
            onRetry={() => void simulation.refetch()}
          />
        </aside>
      </div>

      <Disclaimer className="mt-8" />
    </>
  )
}

interface ResultPanelProps {
  assessment: AssessmentResponse
  originalRequest: PredictionRequest
  request: PredictionRequest | null
  hasChanges: boolean
  hasErrors: boolean
  result: Awaited<ReturnType<typeof predictionService.simulate>> | undefined
  updating: boolean
  error: unknown
  onRetry: () => void
}

function ResultPanel({ assessment, originalRequest, request, hasChanges, hasErrors, result, updating, error, onRetry }: ResultPanelProps) {
  if (hasErrors) {
    return <Callout tone="danger">Fix the highlighted answers to run the simulation.</Callout>
  }
  if (!hasChanges) {
    return (
      <div className="rounded-card border border-dashed border-line-strong p-6 text-ink-soft">
        <Badge tone="hypothetical" className="mb-3"><FlaskConical aria-hidden className="size-3" />Hypothetical</Badge>
        <p className="font-medium text-ink">Change a habit to see a result</p>
        <p className="mt-1">Move a slider or edit a number. The estimate for those answers appears here, next to your latest assessment.</p>
      </div>
    )
  }
  if (error) {
    const message = error instanceof ApiError ? error.message : toErrorMessage(error)
    return <ErrorState title="We couldn't run that simulation" message={message} onRetry={onRetry} />
  }
  if (!result || !request) return <Skeleton className="h-96 w-full rounded-card" />

  return <SimulationResult original={assessment} originalRequest={originalRequest} request={request} simulation={result} updating={updating} />
}

/** On phones the result is below the controls, so a short summary stays in view while editing. */
function MobileSummary({ score, reference }: { score: number; reference: number }) {
  return (
    <div className="sticky top-14 z-20 -mx-4 mb-6 border-b border-lower/40 bg-canvas/95 px-4 py-2.5 backdrop-blur lg:hidden" role="status">
      <span className="text-sm text-ink-soft">Hypothetical: </span>
      <span className="font-semibold tabular-nums text-ink">{formatScore(score)}</span>
      <span className="text-sm text-ink-soft"> · {describeGap(score - reference, 'your latest')}</span>
    </div>
  )
}

function WhatIfSkeleton() {
  return (
    <div role="status" aria-label="Loading your latest assessment" className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_25rem]">
      <Skeleton className="h-96 rounded-card" />
      <Skeleton className="h-96 rounded-card" />
    </div>
  )
}

