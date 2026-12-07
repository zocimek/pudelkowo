import { formatStep, type StepObservation } from './step'
import type { Locale } from '../../locales'
import { labCopy } from '../../locales/lab'
export type StepSummaryProps = {
  observation: StepObservation | null
  locale: Locale
}
export function StepSummary({ observation, locale }: StepSummaryProps) {
  const result = observation && formatStep(observation, locale)
  return (
    <div
      key={locale}
      role="status"
      aria-label={labCopy[locale].summary}
      aria-atomic="true"
    >
      {result ? (
        <>
          <p>{result.instruction}</p>
          <p>{result.effects.join(' · ')}</p>
          <p>{result.next}</p>
        </>
      ) : (
        labCopy[locale].noStep
      )}
    </div>
  )
}
