import { useState, type ReactNode } from 'react'
import { Button } from '../../src/components/base/Button'
import { TextField } from '../../src/components/base/TextField'
import { copy } from './journey-copy'
import type { Locale } from '../../src/locales'

// Only a published rehearsal value is accepted. Typed text never leaves this form.
export function AccountProof({
  locale,
  expected,
  label,
  action,
  onSuccess,
  children,
  parentConfirmation = false,
}: {
  locale: Locale
  expected: string
  label: string
  action: string
  onSuccess: () => void
  children?: ReactNode
  parentConfirmation?: boolean
}) {
  const t = copy(locale)
  const [value, setValue] = useState('')
  const [invalid, setInvalid] = useState(false)
  return (
    <form
      data-access-form=""
      autoComplete="off"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        if (value !== expected) {
          setInvalid(true)
          const input = event.currentTarget.querySelector(
            'input[type=password]',
          )
          if (input instanceof HTMLInputElement) {
            input.focus()
            input.select()
          }
          return
        }
        setValue('')
        setInvalid(false)
        onSuccess()
      }}
    >
      <TextField
        type="password"
        autoComplete="off"
        label={label}
        value={value}
        hint={
          parentConfirmation ? undefined : t('examplePassword') + ' ' + expected
        }
        error={
          invalid
            ? t(parentConfirmation ? 'wrongParentPassword' : 'wrongPassword')
            : undefined
        }
        onChange={(next) => {
          setValue(next)
          setInvalid(false)
        }}
      />
      {children}
      <Button type="submit" label={action} />
    </form>
  )
}
