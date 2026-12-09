import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Button } from '../components/base/Button'
import { Confirmation } from '../components/base/Confirmation'
import { TextField } from '../components/base/TextField'
import { Select } from '../components/base/Select'
import { FamilyPanel } from './FamilyPanel'
import { ActionForm, PasswordForm, validCurrentPassword } from './ActionForm'
import { familyCopy } from '../locales/family'
import type { AccountKind } from '../api/family-access/client'
import { catalogs, type Locale } from '../locales'
import { accountCopy } from '../locales/account'
import { accessModeHref, type AccessMode } from '../routes'
import type {
  ChallengeAction,
  EmailAction,
} from '../api/individual-access/client'
import { canTrustDevice, type Session } from './session'
import { normalizeQaEmail } from './qaEmail'

type Copy = typeof accountCopy.en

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
  locale,
  account,
  onComplete,
}: {
  mode: ChallengeAction
  locale: Locale
  token: string
  t: Copy
  account: Session
  onComplete: (mode: ChallengeAction) => void
}) {
  const [kind, setKind] = useState<AccountKind>('individual')
  const activationApi = mode === 'activate' ? account.familyApi : null
  const family = familyCopy[locale]
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [error, setError] = useState<'passwordBounds' | 'mismatch'>()
  return (
    <ActionForm
      label={t[mode]}
      t={t}
      failure={activationApi ? family.failure : t.failure}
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
        const request = activationApi
          ? activationApi.activate(token, password, kind, signal)
          : account.api.complete(mode, token, password, signal)
        return request.then((result) => {
          if (!result.ok) return result.reason
          if (!signal.aborted) onComplete(mode)
          return 'success'
        })
      }}
    >
      {activationApi && (
        <>
          <AccountKindField locale={locale} value={kind} onChange={setKind} />
          <p>{family.eligibility}</p>
        </>
      )}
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

function AccountKindField({
  locale,
  value,
  onChange,
}: {
  locale: Locale
  value: AccountKind
  onChange: (value: AccountKind) => void
}) {
  const t = familyCopy[locale]
  return (
    <Select
      label={t.kind}
      value={value}
      options={[
        { value: 'individual', label: t.individual },
        { value: 'family', label: t.family },
      ]}
      onChange={(next) => onChange(next === 'family' ? 'family' : 'individual')}
    />
  )
}

function LoginForm({
  locale,
  label,
  t,
  account,
}: {
  locale: Locale
  label: string
  t: Copy
  account: Session
}) {
  const family = familyCopy[locale]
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
      failure={account.familyApi ? family.failure : t.failure}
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
          <p id="device-trust-hint">
            {account.familyApi ? family.trustHint : t.trustHint}
          </p>
        </div>
      )}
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
  const family = familyCopy[locale]
  const enroll = account.familyApi ? family.enroll : t.enroll
  const familyActive = active && state.family
  const heading = active
    ? familyActive
      ? state.proof
        ? t.security
        : (familyActive.profile?.alias ?? family.picker)
      : t.account
    : mode === 'signin'
      ? common.pages.access.title
      : mode === 'enroll'
        ? enroll
        : t[mode]
  const challenge = mode === 'activate' || mode === 'reset'
  const email = mode === 'enroll' || mode === 'resend' || mode === 'recover'
  const headingRef = useRef<HTMLHeadingElement>(null)
  const sectionRef = useRef<HTMLElement>(null)
  const focusKey = familyActive
    ? familyActive.contextKey +
      (state.proof
        ? '/security'
        : familyActive.profiles
          ? '/picker'
          : '/learner')
    : active
  const previous = useRef(focusKey)
  const paused = useRef<{ view: string | boolean; control?: string } | null>(
    null,
  )
  const controls = () =>
    Array.from(
      sectionRef.current!.querySelectorAll<HTMLElement>(
        '[data-family-controls] :is(button, input, a[href])',
      ),
    )
  const controlKey = (element: HTMLElement) =>
    [
      element.tagName,
      element.getAttribute('name') ??
        element.getAttribute('href') ??
        element.textContent,
    ].join(':')

  useLayoutEffect(() => {
    if (!familyActive) return
    return account.subscribe(() => {
      if (account.getState().status !== 'checking' || paused.current) return
      // Capture the control before the checking render removes the private DOM.
      const focused = document.activeElement
      const control = controls().find(
        (element) =>
          element === focused ||
          document
            .getElementById(element.getAttribute('aria-controls') ?? '')
            ?.contains(focused),
      )
      paused.current = {
        view: focusKey,
        control: control && controlKey(control),
      }
    })
  }, [account, familyActive, focusKey])

  useLayoutEffect(() => {
    const saved = paused.current
    if (saved) {
      if (state.status === 'checking') return
      paused.current = null
      previous.current = focusKey
      // Focus left on the body falls back to the heading, whether or not a
      // control was saved, since the paused view skipped the generation fallback.
      if (document.activeElement === document.body) {
        const restored =
          saved.control && saved.view === focusKey
            ? controls().find(
                (element) => controlKey(element) === saved.control,
              )
            : undefined
        const destination = restored ?? headingRef.current!
        destination.focus()
      }
      return
    }
    if (previous.current !== focusKey) {
      previous.current = focusKey
      headingRef.current!.focus()
    }
  }, [focusKey, state.status])
  // A replaced session remounts the private controls; keep keyboard users
  // on the page instead of dropping focus to the document body.
  const generation = useRef(state.generation)
  useEffect(() => {
    if (generation.current === state.generation) return
    generation.current = state.generation
    // A concealed family view restores its saved control once it resumes.
    if (paused.current) return
    if (document.activeElement === document.body) headingRef.current!.focus()
  }, [state.generation])
  return (
    <section
      ref={sectionRef}
      data-section-screen=""
      className="grid gap-learning"
    >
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
      {mode === 'signin' && state.family && (
        <FamilyPanel
          key={state.family.contextKey}
          locale={locale}
          view={state.family}
          account={account}
          elevated={Boolean(state.proof)}
          guestHref={guestHref}
          concealed={!active}
        />
      )}
      {active ? (
        <div
          key={state.generation}
          className="grid gap-learning"
          data-family-controls={familyActive ? '' : undefined}
        >
          {!familyActive && (
            <>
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
                  <PasswordForm
                    key={state.proof ? 'elevated' : 'locked'}
                    focus={Boolean(state.proof)}
                    t={t}
                    label={state.proof ? t.revoke : t.confirm}
                    action={state.proof ? account.revoke : account.confirm}
                    success={state.proof ? t.revoked : undefined}
                  />
                </section>
              )}
            </>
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
              locale={locale}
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
          <LoginForm
            locale={locale}
            label={common.signIn}
            t={t}
            account={account}
          />
          <div className="flex flex-wrap gap-lab-subgroup">
            <a href={href('enroll')}>{enroll}</a>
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
