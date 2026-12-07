import type { Locale } from '../../locales'
import { labCopy } from '../../locales/lab'
export type ProgramOutputProps = { value: string; locale: Locale }
export function ProgramOutput({ value, locale }: ProgramOutputProps) {
  const copy = labCopy[locale]
  return (
    <section aria-label={copy.output}>
      <h2>{copy.output}</h2>
      {value === '' ? (
        <p>{copy.emptyOutput}</p>
      ) : (
        <pre data-output="">{value}</pre>
      )}
    </section>
  )
}
