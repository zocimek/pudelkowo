import { Select, type SelectProps } from '../base/Select'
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
  input?: {
    label: string
    value: string
    prefix?: 'na' | 'o'
    invalid?: boolean
    describedBy?: string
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
  input,
  jumps,
}: InstructionFieldsProps) {
  return (
    <>
      <span data-row-opcode="" data-family={family}>
        {compact(instruction)}
      </span>
      {box && compact(box)}
      {comparison && compact(comparison)}
      {input && (
        <span data-operand-phrase="">
          {input.prefix && <span lang="pl">{input.prefix}</span>}
          <input
            data-operand=""
            aria-label={input.label}
            aria-invalid={input.invalid}
            aria-describedby={input.describedBy}
            value={input.value}
            onChange={(event) => input.onChange(event.currentTarget.value)}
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
