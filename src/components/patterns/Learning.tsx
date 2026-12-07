import type { ReactNode } from 'react'
import { Button } from '../base/Button'
import { TextField } from '../base/TextField'

export type LearningProps = {
  question: string
  context?: ReactNode
  attempt: ReactNode
  result: ReactNode
  hint?: ReactNode
  embedded?: boolean
}

export function Learning({
  question,
  context,
  attempt,
  result,
  hint,
  embedded = false,
}: LearningProps) {
  const Region = embedded ? 'section' : 'main'
  const Heading = embedded ? 'h2' : 'h1'
  return (
    <Region data-learning="">
      <Heading>{question}</Heading>
      {context}
      {attempt}
      {result}
      {hint}
    </Region>
  )
}

export function NumericAnswerForm({
  label,
  value,
  error,
  required,
  signed = false,
  onChange,
  onCheck,
  checkLabel,
}: {
  label: string
  value: string
  error?: string
  required?: boolean
  signed?: boolean
  onChange: (value: string) => void
  onCheck: () => void
  checkLabel: string
}) {
  return (
    <form
      data-numeric-answer=""
      onSubmit={(event) => {
        event.preventDefault()
        onCheck()
      }}
    >
      <TextField
        label={label}
        value={value}
        inputMode={signed ? 'text' : 'numeric'}
        required={required}
        error={error}
        onChange={onChange}
      />
      <Button label={checkLabel} type="submit" />
    </form>
  )
}
