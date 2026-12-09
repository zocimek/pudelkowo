import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react'
import { TextField } from '../components/base/TextField'
import { Button } from '../components/base/Button'
import type { accountCopy } from '../locales/account'
import type { FamilyFailure } from '../api/family-access/client'

type Copy = typeof accountCopy.en
type Outcome = FamilyFailure | 'success'

export function validCurrentPassword(value: string) {
  // Each Unicode code point occupies at most four UTF-8 bytes.
  const size = [...value].length
  return size >= 1 && size <= 256
}

export function ActionForm({
  label,
  t,
  action,
  success,
  failure = t.failure,
  disabled,
  noValidate,
  concealed,
  children,
}: {
  label: string
  t: Copy
  action: (signal: AbortSignal) => Promise<Outcome | undefined> | undefined
  success?: string
  disabled?: boolean
  noValidate?: boolean
  concealed?: boolean
  failure?: Partial<Record<FamilyFailure, string>>
  children: ReactNode
}) {
  const request = useRef<AbortController | null>(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<Outcome>()
  useEffect(() => () => request.current?.abort(), [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (request.current || disabled) return
    const controller = new AbortController()
    const result = action(controller.signal)
    if (!result) return
    request.current = controller
    setResult(undefined)
    setBusy(true)
    const outcome = await result
    if (controller.signal.aborted) return
    request.current = null
    setBusy(false)
    setResult(outcome)
  }

  if (concealed) return null
  return (
    <form
      className="grid gap-lab-subgroup"
      onSubmit={(event) => void submit(event)}
      aria-busy={busy}
      noValidate={noValidate}
    >
      {children}
      <div>
        <Button type="submit" label={label} disabled={busy || disabled} />
      </div>
      {busy && <p role="status">{t.sending}</p>}
      {result === 'success'
        ? success && <p role="status">{success}</p>
        : result && <p role="alert">{failure[result]}</p>}
    </form>
  )
}

export function PasswordForm({
  focus,
  t,
  label,
  action,
  success,
  failure,
  concealed,
}: {
  focus?: boolean
  t: Copy
  label: string
  action: (password: string) => Promise<Outcome>
  success?: string
  failure?: Partial<Record<FamilyFailure, string>>
  concealed?: boolean
}) {
  const [password, setPassword] = useState('')
  const [invalid, setInvalid] = useState(false)
  const [wasConcealed, setWasConcealed] = useState(concealed)
  const field = useRef<HTMLDivElement>(null)
  if (wasConcealed !== concealed) {
    setWasConcealed(concealed)
    if (concealed) setPassword('')
  }
  useEffect(() => {
    if (focus) field.current!.querySelector('input')!.focus()
  }, [focus])
  return (
    <ActionForm
      label={label}
      t={t}
      action={() => {
        if (!validCurrentPassword(password)) {
          setInvalid(true)
          return
        }
        setPassword('')
        return action(password)
      }}
      success={success}
      failure={failure}
      concealed={concealed}
    >
      <div ref={field}>
        <TextField
          label={t.currentPassword}
          name="current-password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          error={invalid ? t.currentBounds : undefined}
          onChange={(value) => {
            setInvalid(false)
            setPassword(value)
          }}
        />
      </div>
    </ActionForm>
  )
}
