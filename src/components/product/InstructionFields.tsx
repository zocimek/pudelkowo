import { Select, type SelectProps } from '../base/Select'
import { OperandField, type OperandFieldProps } from './OperandField'
import type { InstructionChoice } from './InstructionPalette'
import type { Locale } from '../../locales'

type Choice = Pick<
  SelectProps,
  'value' | 'options' | 'onChange' | 'label' | 'invalid' | 'aria-describedby'
>
export type InstructionFieldsProps = {
  locale: Locale
  instruction: Choice
  family: InstructionChoice<string>['family']
  box?: Choice
  comparison?: Choice
  operand?: Omit<OperandFieldProps, 'locale'> & { prefix?: string }
  text?: {
    label: string
    value: string
    onChange: (value: string) => void
  }
  jumps?: readonly {
    prefix?: string
    target: Choice
  }[]
}

function compact(field: Choice, locale: Locale) {
  return (
    <Select
      lang={locale}
      density="compact"
      hideLabel
      label={field.label}
      options={field.options}
      value={field.value}
      onChange={field.onChange}
      invalid={field.invalid}
      aria-describedby={field['aria-describedby']}
    />
  )
}
export function InstructionFields({
  locale,
  instruction,
  family,
  box,
  comparison,
  operand,
  text,
  jumps,
}: InstructionFieldsProps) {
  return (
    <>
      <span data-row-opcode="" data-family={family}>
        {compact(instruction, locale)}
      </span>
      {box && compact(box, locale)}
      {comparison && compact(comparison, locale)}
      {operand && (
        <span data-operand-phrase="">
          {operand.prefix && <span lang={locale}>{operand.prefix}</span>}
          <OperandField
            locale={locale}
            sourceLabel={operand.sourceLabel}
            numberLabel={operand.numberLabel}
            value={operand.value}
            onChange={operand.onChange}
            invalid={operand.invalid}
            describedBy={operand.describedBy}
          />
        </span>
      )}
      {text && (
        <span data-input-measure={text.value}>
          <input
            data-control-input=""
            data-density="compact"
            data-operand=""
            aria-label={text.label}
            value={text.value}
            onChange={(event) => text.onChange(event.currentTarget.value)}
          />
        </span>
      )}
      {jumps?.map(({ prefix, target }, index) => (
        <span key={index} data-operand-phrase="">
          {prefix && <span lang={locale}>{prefix}</span>}
          {compact(target, locale)}
        </span>
      ))}
    </>
  )
}
