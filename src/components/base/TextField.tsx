import { useId, type InputHTMLAttributes } from 'react'

export type TextFieldProps = {
  label: string
  value: string
  density?: 'standard' | 'compact'
  sizing?: 'standard' | 'content'
  error?: string
  type?: 'text' | 'email' | 'password'
  inputMode?: InputHTMLAttributes<HTMLInputElement>['inputMode']
  required?: boolean
  autoComplete?: string
  onChange: (value: string) => void
}

export function TextField({
  label,
  value,
  density,
  sizing,
  error,
  type,
  required,
  inputMode,
  autoComplete,
  onChange,
}: TextFieldProps) {
  const id = useId()
  const errorId = id + '-error'
  const field = (
    <input
      data-control-input=""
      data-density={density}
      id={id}
      type={type}
      required={required}
      inputMode={inputMode}
      autoComplete={autoComplete}
      value={value}
      onChange={(event) => onChange(event.currentTarget.value)}
      aria-invalid={Boolean(error)}
      aria-describedby={error ? errorId : undefined}
    />
  )
  return (
    <div data-control="field" data-sizing={sizing}>
      <label htmlFor={id}>{label}</label>
      {sizing === 'content' ? (
        <span data-input-measure={value} data-density={density}>
          {field}
        </span>
      ) : (
        field
      )}
      {error && (
        <p id={errorId} role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
