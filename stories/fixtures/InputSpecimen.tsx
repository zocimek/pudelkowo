import { useId, useState, type ComponentPropsWithoutRef } from 'react'
import type { Locale } from '../../src/locales'

const copy = {
  en: {
    example: 'Synthetic example',
    label: 'Starting input',
    error: 'Enter a whole number, such as 3.',
  },
  pl: {
    example: 'Przykład syntetyczny',
    label: 'Dane początkowe',
    error: 'Wpisz liczbę całkowitą, na przykład 3.',
  },
} satisfies Record<Locale, Record<'example' | 'label' | 'error', string>>

export type InputProps = Pick<
  ComponentPropsWithoutRef<'input'>,
  'disabled' | 'onChange'
> & { label?: string }
export function InputSpecimen({
  label,
  disabled = false,
  onChange,
}: InputProps) {
  const id = useId()
  const strings = copy[document.documentElement.lang === 'pl' ? 'pl' : 'en']
  const [value, setValue] = useState('3')
  const invalid = !/^-?\d+$/.test(value)
  return (
    <section
      className="focus-specimen"
      data-fixture="PUDELKOWO_STORYBOOK_SYNTHETIC_INPUT"
    >
      <p>{strings.example}</p>
      <label htmlFor={id}>{label || strings.label}</label>
      <input
        id={id}
        disabled={disabled}
        value={value}
        aria-invalid={invalid}
        aria-describedby={invalid ? id + '-error' : undefined}
        onChange={(event) => {
          setValue(event.currentTarget.value)
          onChange?.(event)
        }}
      />
      {invalid && (
        <p role="alert" id={id + '-error'}>
          {strings.error}
        </p>
      )}
    </section>
  )
}
