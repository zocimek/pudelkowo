import { useId, type InputHTMLAttributes } from 'react'

export type TextFieldProps = {
  label: string
  value: string
  density?: 'standard' | 'compact'
  sizing?: 'standard' | 'content'
  hint?: string
  error?: string
  type?: 'text' | 'email' | 'password'
  inputMode?: InputHTMLAttributes<HTMLInputElement>['inputMode']
  name?: string
  placeholder?: string
  required?: boolean
  autoComplete?: string
  onChange: (value: string) => void
}

export function TextField({
  label,
  value,
  density,
  sizing,
  hint,
  error,
  type,
  name,
  placeholder,
  required,
  inputMode,
  autoComplete,
  onChange,
}: TextFieldProps) {
  const id = useId()
  const hintId = id + '-hint'
  const errorId = id + '-error'
  const description = [hint && hintId, error && errorId]
    .filter(Boolean)
    .join(' ')
  const field = (
    <input
      data-control-input=""
      data-density={density}
      id={id}
      name={name}
      placeholder={placeholder}
      type={type}
      required={required}
      inputMode={inputMode}
      autoComplete={autoComplete}
      value={value}
      onChange={(event) => onChange(event.currentTarget.value)}
      aria-invalid={Boolean(error)}
      aria-describedby={description || undefined}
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
      {hint && <small id={hintId}>{hint}</small>}
      {error && (
        <p id={errorId} role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
