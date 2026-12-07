import { useRef } from 'react'
import type { Locale } from '../../locales'
import { labCopy } from '../../locales/lab'
import { Select } from '../base/Select'
import { letters } from './step'

export type OperandDraft =
  | { kind: 'box'; value: (typeof letters)[number] }
  | { kind: 'number'; value: string }

export type OperandFieldProps = {
  locale: Locale
  sourceLabel: string
  numberLabel: string
  value: OperandDraft
  onChange: (value: OperandDraft) => void
  invalid?: boolean
  describedBy?: string
}

export function OperandField({
  locale,
  sourceLabel,
  numberLabel,
  value,
  onChange,
  invalid,
  describedBy,
}: OperandFieldProps) {
  const copy = labCopy[locale]
  const numberInput = useRef<HTMLInputElement>(null)
  return (
    <span data-operand-field="" data-source={value.kind}>
      {value.kind === 'number' && (
        <span data-input-measure={value.value}>
          <input
            data-control-input=""
            data-density="compact"
            ref={numberInput}
            data-operand=""
            aria-label={numberLabel}
            aria-invalid={invalid}
            aria-describedby={describedBy}
            value={value.value}
            onChange={(event) =>
              onChange({ kind: 'number', value: event.currentTarget.value })
            }
          />
        </span>
      )}
      <Select
        lang={locale}
        density="compact"
        hideLabel
        label={sourceLabel}
        options={[
          ...letters.map((letter) => ({
            value: letter,
            label: copy.destination + ' ' + letter,
            displayLabel: letter,
            searchText: letter,
            group: copy.boxValueGroup,
          })),
          { value: 'number', label: copy.enterNumber, displayLabel: '' },
        ]}
        value={value.kind === 'number' ? 'number' : value.value}
        onChange={(choice) =>
          onChange(
            choice === 'number'
              ? { kind: 'number', value: '' }
              : { kind: 'box', value: choice as (typeof letters)[number] },
          )
        }
        focusAfterSelect={(choice) =>
          choice === 'number' ? numberInput.current : null
        }
      />
    </span>
  )
}
