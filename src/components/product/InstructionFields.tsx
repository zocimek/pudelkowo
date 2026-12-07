import { Select, type SelectProps } from '../base/Select'
import { OperandField, type OperandFieldProps } from './OperandField'
import type { InstructionChoice } from './InstructionPalette'

type Choice = Pick<
  SelectProps,
  'value' | 'options' | 'onChange' | 'label' | 'invalid' | 'aria-describedby'
>
export type InstructionFieldsProps = {
  instruction: Choice
  family: InstructionChoice<string>['family']
  box?: Choice
  comparison?: Choice
  operand?: OperandFieldProps & { prefix?: 'na' | 'o' }
  text?: {
    label: string
    value: string
    onChange: (value: string) => void
  }
  jumps?: readonly {
    prefix?: 'skocz do' | 'inaczej skocz do'
    target: Choice
  }[]
}

function compact(field: Choice) {
  return (
    <Select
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
        {compact(instruction)}
      </span>
      {box && compact(box)}
      {comparison && compact(comparison)}
      {operand && (
        <span data-operand-phrase="">
          {operand.prefix && <span lang="pl">{operand.prefix}</span>}
          <OperandField
            locale={operand.locale}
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
      {jumps?.map(({ prefix, target }) => (
        <span key={target.label} data-operand-phrase="">
          {prefix && <span lang="pl">{prefix}</span>}
          {compact(target)}
        </span>
      ))}
    </>
  )
}
