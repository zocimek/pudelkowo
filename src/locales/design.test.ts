import { expect, it } from 'vitest'
import { designCopy } from './design'

it.each([
  ['pl', 'Krok', 'Wpisz liczbę'],
  ['en', 'Step', 'Enter a number'],
] as const)(
  'names the step and the input recovery in %s',
  (locale, step, recovery) => {
    expect(designCopy[locale].step).toBe(step)
    expect(designCopy[locale].invalid).toContain(recovery)
    expect(designCopy[locale].longOption).toMatch(
      locale === 'pl' ? /^Wczytaj do/ : /^Read into/,
    )
  },
)
