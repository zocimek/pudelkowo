import { useId } from 'react'

export type TextFieldProps = {
  label: string
  value: string
  error?: string
  onChange: (value: string) => void
}

export function TextField({ label, value, error, onChange }: TextFieldProps) {
  const id = useId()
  const errorId = id + '-error'
  return (
    <div data-control="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
      />
      {error && (
        <p id={errorId} role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
