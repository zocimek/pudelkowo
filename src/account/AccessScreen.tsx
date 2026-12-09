import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react'
import { Button } from '../components/base/Button'
import { Confirmation } from '../components/base/Confirmation'
import { TextField } from '../components/base/TextField'
import { catalogs, type Locale } from '../locales'
import { accountCopy } from '../locales/account'
import { accessModeHref, type AccessMode } from '../routes'
import type {
  AccessFailure,
  ChallengeAction,
  EmailAction,
} from '../api/individual-access/client'
import { canTrustDevice, type Session } from './session'
import { normalizeQaEmail } from './qaEmail'

type Copy = typeof accountCopy.en
type Outcome = AccessFailure | 'success'

function validCurrentPassword(value: string) {
  // Each Unicode code point occupies at most four UTF-8 bytes.
  const size = [...value].length
  return size >= 1 && size <= 256
}

function ActionForm({
  label,
  t,
  action,
  success,
  noValidate,
  children,
}: {
  label: string
  t: Copy
  action: (signal: AbortSignal) => Promise<Outcome> | undefined
  success?: string
  noValidate?: boolean
  children: ReactNode
}) {
  const request = useRef<AbortController | null>(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<Outcome>()
  useEffect(() => () => request.current?.abort(), [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (request.current) return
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

  return (
    <form
      className="grid gap-lab-subgroup"
      onSubmit={(event) => void submit(event)}
      aria-busy={busy}
      noValidate={noValidate}
    >
      {children}
      <div>
        <Button type="submit" label={label} disabled={busy} />
      </div>
      {busy && <p role="status">{t.sending}</p>}
      {result === 'success'
        ? success && <p role="status">{success}</p>
        : result && <p role="alert">{t.failure[result]}</p>}
    </form>
  )
}

function EmailForm({
  mode,
  t,
  account,
}: {
  mode: EmailAction
  t: Copy
  account: Session
}) {
  const [email, setEmail] = useState('')
  const [invalidEmail, setInvalidEmail] = useState(false)
  return (
    <ActionForm
      label={t.send}
      t={t}
      noValidate
      action={(signal) => {
        const address = normalizeQaEmail(email)
        if (!address) {
          setInvalidEmail(true)
          return
        }
        return account.api
          .email(mode, address, signal)
          .then((result) => (result.ok ? 'success' : result.reason))
      }}
      success={mode === 'recover' ? t.recoverySent : t.enrollmentSent}
    >
      <TextField
        label={t.email}
        name="email"
        type="text"
        inputMode="email"
        autoComplete="email"
        required
        value={email}
        hint={t.qaEmail}
        error={invalidEmail ? t.emailBounds : undefined}
        onChange={(value) => {
          setInvalidEmail(false)
          setEmail(value)
        }}
      />
    </ActionForm>
  )
}

function ChallengeForm({
  mode,
  token,
  t,
  account,
  onComplete,
}: {
  mode: ChallengeAction
  token: string
  t: Copy
  account: Session
  onComplete: (mode: ChallengeAction) => void
}) {
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [error, setError] = useState<'passwordBounds' | 'mismatch'>()
  return (
    <ActionForm
      label={t[mode]}
      t={t}
      action={(signal) => {
        const size = [...password].length
        if (size < 15 || size > 128) {
          setError('passwordBounds')
          return
        }
        if (password !== repeat) {
          setError('mismatch')
          return
        }
        return account.api
          .complete(mode, token, password, signal)
          .then((result) => {
            if (!result.ok) return result.reason
            if (!signal.aborted) onComplete(mode)
            return 'success'
          })
      }}
    >
      <TextField
        label={t.newPassword}
        name="password"
        type="password"
        autoComplete="new-password"
        required
        value={password}
        hint={error === 'passwordBounds' ? undefined : t.passwordBounds}
        error={error === 'passwordBounds' ? t.passwordBounds : undefined}
        onChange={(value) => {
          setError(undefined)
          setPassword(value)
        }}
      />
      <TextField
        label={t.repeatPassword}
        name="confirm-password"
        type="password"
        autoComplete="new-password"
        required
        value={repeat}
        onChange={(value) => {
          setError(undefined)
          setRepeat(value)
        }}
        error={error === 'mismatch' ? t.mismatch : undefined}
      />
    </ActionForm>
  )
}

function LoginForm({
  label,
  t,
  account,
}: {
  label: string
  t: Copy
  account: Session
}) {
  const [email, setEmail] = useState('')
  const [invalidEmail, setInvalidEmail] = useState(false)
  const [password, setPassword] = useState('')
  const [invalid, setInvalid] = useState(false)
  const [storage] = useState(canTrustDevice)
  const [trust, setTrust] = useState(false)
  return (
    <ActionForm
      label={label}
      t={t}
      noValidate
      action={() => {
        const address = normalizeQaEmail(email)
        if (!address) {
          setInvalidEmail(true)
          return
        }
        if (!validCurrentPassword(password)) {
          setInvalid(true)
          return
        }
        setPassword('')
        return account.login(address, password, trust)
      }}
    >
      <TextField
        label={t.email}
        name="email"
        type="text"
        inputMode="email"
        autoComplete="username"
        required
        value={email}
        hint={t.qaEmail}
        error={invalidEmail ? t.emailBounds : undefined}
        onChange={(value) => {
          setInvalidEmail(false)
          setEmail(value)
        }}
      />
      <TextField
        label={t.password}
        name="password"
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
      <p>{t.shared}</p>
      {storage && (
        <div>
          <label className="flex items-center gap-lab-subgroup">
            <input
              type="checkbox"
              checked={trust}
              onChange={(event) => setTrust(event.currentTarget.checked)}
              aria-describedby="device-trust-hint"
            />
            {t.trust}
          </label>
          <p id="device-trust-hint">{t.trustHint}</p>
        </div>
      )}
    </ActionForm>
  )
}

function SecurityForm({
  elevated,
  t,
  account,
}: {
  elevated: boolean
  t: Copy
  account: Session
}) {
  const [password, setPassword] = useState('')
  const [invalid, setInvalid] = useState(false)
  const field = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (elevated) field.current!.querySelector('input')!.focus()
  }, [elevated])
  return (
    <ActionForm
      label={elevated ? t.revoke : t.confirm}
      t={t}
      action={() => {
        if (!validCurrentPassword(password)) {
          setInvalid(true)
          return
        }
        setPassword('')
        return elevated ? account.revoke(password) : account.confirm(password)
      }}
      success={elevated ? t.revoked : undefined}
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

export function AccessScreen({
  mode,
  token,
  locale,
  guestHref,
  account,
  state,
  onLogout,
  completed,
  onComplete,
}: {
  mode: AccessMode
  token: string | null
  locale: Locale
  guestHref: string
  account: Session
  state: ReturnType<Session['getState']>
  onLogout: () => void
  completed: ChallengeAction | null
  onComplete: (mode: ChallengeAction) => void
}) {
  const t = accountCopy[locale]
  const common = catalogs[locale]
  const href = (next: AccessMode) => accessModeHref(next, guestHref)
  const active = state.status === 'active' && mode === 'signin'
  const heading = active
    ? t.account
    : mode === 'signin'
      ? common.pages.access.title
      : t[mode]
  const challenge = mode === 'activate' || mode === 'reset'
  const email = mode === 'enroll' || mode === 'resend' || mode === 'recover'
  const headingRef = useRef<HTMLHeadingElement>(null)
  const previous = useRef(active)
  useEffect(() => {
    if (previous.current !== active) {
      previous.current = active
      headingRef.current!.focus()
    }
  }, [active])
  // A replaced session remounts the private controls; keep keyboard users
  // on the page instead of dropping focus to the document body.
  const generation = useRef(state.generation)
  useEffect(() => {
    if (generation.current === state.generation) return
    generation.current = state.generation
    if (document.activeElement === document.body) headingRef.current!.focus()
  }, [state.generation])
  return (
    <section data-section-screen="" className="grid gap-learning">
      <h1 tabIndex={-1} ref={headingRef}>
        {heading}
      </h1>
      {mode === 'signin' &&
        completed &&
        (state.status === 'guest' || active) && (
          <p role="status">
            {completed === 'activate' ? t.activated : t.resetDone}
          </p>
        )}
      {active ? (
        <div key={state.generation} className="grid gap-learning">
          <p>
            {!state.hasProfile
              ? t.noProfile
              : state.trusted
                ? t.trusted
                : t.signedIn}
          </p>
          {state.hasProfile && (
            <section
              aria-labelledby="account-security"
              className="grid gap-lab-subgroup"
            >
              <h2 id="account-security">{t.security}</h2>
              <p>{state.proof ? t.revokeHint : t.failure.proof}</p>
              <SecurityForm
                key={state.proof ? 'elevated' : 'locked'}
                elevated={Boolean(state.proof)}
                t={t}
                account={account}
              />
            </section>
          )}
          <div>
            <Confirmation
              title={t.logoutQuestion}
              description={t.logoutDescription}
              action={t.logout}
              cancel={t.cancel}
              onConfirm={onLogout}
              focusAfterConfirm={() =>
                document.querySelector('[data-learner-main] h1')
              }
              destructive
            />
          </div>
        </div>
      ) : challenge ? (
        <>
          {token ? (
            <ChallengeForm
              key={token}
              mode={mode}
              token={token}
              t={t}
              account={account}
              onComplete={onComplete}
            />
          ) : (
            <p role="alert">{t.failure.challenge}</p>
          )}
          <div>
            <a href={href(mode === 'activate' ? 'resend' : 'recover')}>
              {t[mode === 'activate' ? 'resend' : 'recover']}
            </a>
          </div>
        </>
      ) : email ? (
        <EmailForm key={mode} mode={mode} t={t} account={account} />
      ) : state.status === 'checking' || state.status === 'exiting' ? (
        <p role="status">
          {state.status === 'checking' ? t.checking : t.exiting}
        </p>
      ) : state.status === 'unavailable' ? (
        <div className="grid gap-lab-subgroup">
          <p role="status">{common.pages.access.description}</p>
          <div>
            <Button
              label={t.retry}
              onClick={() => void account.revalidate(true)}
            />
          </div>
        </div>
      ) : (
        <>
          <LoginForm label={common.signIn} t={t} account={account} />
          <div className="flex flex-wrap gap-lab-subgroup">
            <a href={href('enroll')}>{t.enroll}</a>
            <a href={href('resend')}>{t.resend}</a>
            <a href={href('recover')}>{t.recover}</a>
          </div>
        </>
      )}
      <div className="flex flex-wrap gap-lab-subgroup">
        {mode !== 'signin' && <a href={href('signin')}>{common.signIn}</a>}
        <a data-return="" href={guestHref}>
          {common.continueAsGuest}
        </a>
      </div>
    </section>
  )
}
