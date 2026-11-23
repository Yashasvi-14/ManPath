import { Controller, type UseFormReturn } from 'react-hook-form'
import { ACADEMIC_LEVELS, GENDERS, PLATFORMS, PURPOSES, STRESS_LEVELS, type PredictionRequest } from '@/api/types'
import { ChoiceGroup } from '@/components/ui/ChoiceGroup'
import { Field } from '@/components/ui/Field'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { FIELD_HINTS } from '@/features/assessment/fields'
import type { AssessmentFormValues } from '@/features/assessment/schema'
import { featureLabel, featureUnit } from '@/lib/features'
import { COUNTRY_OPTIONS, countryLabel } from '@/lib/options'

export type AssessmentForm = UseFormReturn<AssessmentFormValues, unknown, PredictionRequest>

type Name = keyof AssessmentFormValues

function useFieldHelpers(form: AssessmentForm) {
  const errors = form.formState.errors
  const error = (name: Name) => errors[name]?.message

  /** A typed-number question with a unit suffix. */
  const numberField = (name: Name, options: { decimal?: boolean } = {}) => (
    <Field key={name} label={featureLabel(name)} hint={FIELD_HINTS[name]} error={error(name)}>
      {(control) => (
        <Input
          {...control}
          {...form.register(name)}
          unit={featureUnit(name)}
          inputMode={options.decimal === false ? 'numeric' : 'decimal'}
          autoComplete="off"
        />
      )}
    </Field>
  )

  /** A tile-style radio group. */
  const choiceField = <T extends string>(
    name: Name,
    options: readonly T[],
    columns: 2 | 3 | 4 = 2,
    label?: (value: T) => string,
  ) => (
    <Controller
      key={name}
      control={form.control}
      name={name}
      render={({ field }) => (
        <ChoiceGroup
          legend={featureLabel(name)}
          hint={FIELD_HINTS[name]}
          error={error(name)}
          name={name}
          value={field.value as T | ''}
          options={options.map((value) => ({ value, label: label?.(value) }))}
          onChange={field.onChange}
          onBlur={field.onBlur}
          columns={columns}
        />
      )}
    />
  )

  const selectField = (name: Name, values: readonly string[], format: (value: string) => string = (v) => v) => (
    <Field key={name} label={featureLabel(name)} hint={FIELD_HINTS[name]} error={error(name)}>
      {(control) => (
        <Select {...control} {...form.register(name)} placeholder="Choose an option">
          {values.map((value) => (
            <option key={value} value={value}>
              {format(value)}
            </option>
          ))}
        </Select>
      )}
    </Field>
  )

  return { numberField, choiceField, selectField }
}

export function ProfileStep({ form }: { form: AssessmentForm }) {
  const { numberField, choiceField, selectField } = useFieldHelpers(form)
  return (
    <div className="space-y-6">
      {numberField('Age', { decimal: false })}
      {choiceField('Gender', GENDERS, 2)}
      {choiceField('Academic_Level', ACADEMIC_LEVELS, 3)}
      {selectField('Country', COUNTRY_OPTIONS, countryLabel)}
    </div>
  )
}

export function UsageStep({ form }: { form: AssessmentForm }) {
  const { numberField, choiceField, selectField } = useFieldHelpers(form)
  return (
    <div className="space-y-6">
      <div className="grid gap-6 sm:grid-cols-2">
        {numberField('Study_Hours')}
        {numberField('Avg_Daily_Usage_Hours')}
      </div>
      {numberField('Daily_Unlocks', { decimal: false })}
      {selectField('Most_Used_Platform', PLATFORMS)}
      {choiceField('Purpose_Of_Use', PURPOSES, 4)}
    </div>
  )
}

export function WellbeingStep({ form }: { form: AssessmentForm }) {
  const { numberField, choiceField } = useFieldHelpers(form)
  return (
    <div className="space-y-6">
      <div className="grid gap-6 sm:grid-cols-2">
        {numberField('Sleep_Hours_Per_Night')}
        {numberField('Physical_Activity_Hours')}
      </div>
      {choiceField('Stress_Level', STRESS_LEVELS, 4)}
    </div>
  )
}
