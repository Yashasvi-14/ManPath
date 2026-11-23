import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { ApiError, toErrorMessage } from '@/api/errors'
import { queryKeys } from '@/api/queryKeys'
import { predictionService } from '@/api/services/predictions'
import type { PredictionRequest } from '@/api/types'
import { Disclaimer } from '@/components/feedback/Disclaimer'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Callout } from '@/components/ui/Callout'
import { Card } from '@/components/ui/Card'
import { ProfileStep, UsageStep, WellbeingStep, type AssessmentForm } from '@/features/assessment/FormSteps'
import { StepProgress } from '@/features/assessment/StepProgress'
import type { AssessmentResultState } from '@/features/assessment/resultState'
import {
  ASSESSMENT_STEPS,
  EMPTY_ASSESSMENT_FORM,
  assessmentFormSchema,
  stepIndexForField,
  type AssessmentFormValues,
} from '@/features/assessment/schema'
import { AnswersSummary } from '@/features/results/AnswersSummary'

const REVIEW_STEP = ASSESSMENT_STEPS.length
const STEP_TITLES = [...ASSESSMENT_STEPS.map((step) => step.title), 'Review']

export default function AssessmentPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [stepIndex, setStepIndex] = useState(0)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const isFirstRender = useRef(true)

  // Values are kept in one form across steps, so going back never loses an answer.
  const form: AssessmentForm = useForm<AssessmentFormValues, unknown, PredictionRequest>({
    resolver: zodResolver(assessmentFormSchema),
    defaultValues: EMPTY_ASSESSMENT_FORM,
    mode: 'onTouched',
  })

  // Start each step at its heading so keyboard and screen-reader users know where they are.
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false
      return
    }
    headingRef.current?.focus()
  }, [stepIndex])

  const mutation = useMutation({
    mutationFn: (values: PredictionRequest) => predictionService.predict(values),
    onSuccess: (result, input) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.analytics })
      void queryClient.invalidateQueries({ queryKey: queryKeys.assessments.all })
      navigate('/assessment/result', { state: { result, input } satisfies AssessmentResultState })
    },
    onError: (error) => {
      // Client validation mirrors the backend, so field errors are rare; if one does
      // come back, show it on the field and take the person to its step.
      if (error instanceof ApiError && Object.keys(error.fieldErrors).length > 0) {
        let firstStep = Number.POSITIVE_INFINITY
        for (const [field, message] of Object.entries(error.fieldErrors)) {
          const step = stepIndexForField(field)
          if (step === -1) continue
          form.setError(field as keyof AssessmentFormValues, { message })
          firstStep = Math.min(firstStep, step)
        }
        if (Number.isFinite(firstStep)) {
          setStepIndex(firstStep)
          return
        }
      }
      setSubmitError(toErrorMessage(error))
    },
  })

  async function goNext() {
    const step = ASSESSMENT_STEPS[stepIndex]
    if (!step) return
    const valid = await form.trigger([...step.fields])
    if (!valid) {
      const firstInvalid = step.fields.find((field) => form.formState.errors[field])
      if (firstInvalid) form.setFocus(firstInvalid)
      return
    }
    setStepIndex((index) => index + 1)
  }

  function goBack() {
    setSubmitError(null)
    setStepIndex((index) => Math.max(0, index - 1))
  }

  const submit = form.handleSubmit(
    (values) => {
      setSubmitError(null)
      mutation.mutate(values)
    },
    (errors) => {
      // Something earlier became invalid; send the person back to it.
      const first = Object.keys(errors)
        .map(stepIndexForField)
        .filter((index) => index >= 0)
        .sort((a, b) => a - b)[0]
      if (first !== undefined) setStepIndex(first)
    },
  )

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    // Pressing Enter inside a field advances the step; it never submits early.
    if (stepIndex < REVIEW_STEP) void goNext()
    else void submit()
  }

  const step = ASSESSMENT_STEPS[stepIndex]
  const reviewing = stepIndex === REVIEW_STEP
  const parsed = reviewing ? assessmentFormSchema.safeParse(form.getValues()) : null

  return (
    <>
      <PageHeader
        title="New assessment"
        description="Answer a few questions about your routine to get an estimate."
      />

      <div className="max-w-2xl">
        <StepProgress titles={STEP_TITLES} current={stepIndex} />

        <form noValidate onSubmit={handleSubmit}>
          <Card className="sm:p-8">
            <h2 ref={headingRef} tabIndex={-1} className="text-heading text-ink outline-none">
              {reviewing ? 'Review your answers' : step?.title}
            </h2>
            <p className="mb-6 mt-1 text-ink-soft">
              {reviewing
                ? 'Check everything looks right. Submitting saves these answers and your estimate to your history.'
                : step?.description}
            </p>

            {stepIndex === 0 ? <ProfileStep form={form} /> : null}
            {stepIndex === 1 ? <UsageStep form={form} /> : null}
            {stepIndex === 2 ? <WellbeingStep form={form} /> : null}
            {reviewing && parsed?.success ? <AnswersSummary inputs={parsed.data} onEditStep={setStepIndex} /> : null}
          </Card>

          {reviewing ? <Disclaimer className="mt-6" /> : null}

          {submitError ? (
            <Callout tone="danger" className="mt-6">
              <p className="font-medium">We couldn't calculate your estimate.</p>
              <p className="mt-0.5 text-ink-soft">{submitError} Your answers are still here, so you can try again.</p>
            </Callout>
          ) : null}

          <div className="mt-6 flex items-center justify-between gap-3">
            {stepIndex > 0 ? (
              <Button variant="ghost" onClick={goBack} disabled={mutation.isPending}>
                <ArrowLeft aria-hidden className="size-4" />
                Back
              </Button>
            ) : (
              <span />
            )}
            {reviewing ? (
              <Button type="submit" size="lg" loading={mutation.isPending}>
                {mutation.isPending ? 'Calculating…' : 'Get my estimate'}
              </Button>
            ) : (
              <Button type="submit">
                {stepIndex === REVIEW_STEP - 1 ? 'Review answers' : 'Continue'}
                <ArrowRight aria-hidden className="size-4" />
              </Button>
            )}
          </div>
        </form>
      </div>
    </>
  )
}
