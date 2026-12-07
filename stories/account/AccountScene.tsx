import { Confirmation } from '../../src/components/base/Confirmation'
import { useId, useState, type ReactNode } from 'react'
import { Button } from '../../src/components/base/Button'
import { TextField } from '../../src/components/base/TextField'
import { Select } from '../../src/components/base/Select'
import type { Locale } from '../../src/locales'
import { accountCopy, type AccountCopy } from './copy'
import { Scene, type NoticeKey } from './Scene'

export const accountStates = [
  'login',
  'register',
  'verifyPending',
  'verify',
  'recover',
  'resetPending',
  'reset',
  'invalidLogin',
  'expiredLink',
  'limited',
  'individual',
  'family',
  'confirm',
  'profiles',
  'emptyProfiles',
  'create',
  'security',
  'expired',
  'denied',
  'logoutPending',
  'incomplete',
  'loggedOut',
  'trusted',
  'storageDenied',
] as const
export type AccountState = (typeof accountStates)[number]
export function AccountScene({
  locale,
  initial,
  href,
}: {
  locale: Locale
  href: (id: string) => string
  initial: AccountState
}) {
  const t = accountCopy[locale]
  const waitMessage = useId()
  const [state, setState] = useState<AccountState>(initial)
  const [fromSettings, setFromSettings] = useState(false)
  const [kind, setKind] = useState(
    initial === 'individual' ? 'individual' : 'family',
  )
  const [names, setNames] = useState(
    initial === 'emptyProfiles' ? [] : ['Mika', 'Ola'],
  )
  const [active, setActive] = useState('Mika')
  const [alias, setAlias] = useState('')
  const [email, setEmail] = useState('mika@example.invalid')
  const [password, setPassword] = useState('')
  const [trusted, setTrusted] = useState(initial === 'trusted')
  const [guestAnswer, setGuestAnswer] = useState('')
  const [guestFeedback, setGuestFeedback] = useState(false)
  const [notice, setNotice] = useState<NoticeKey | null>(null)
  function go(next: AccountState) {
    setPassword('')
    setNotice(null)
    setState(next)
  }
  const secondary = (label: string, next: AccountState) => (
    <Button label={label} variant="secondary" onClick={() => go(next)} />
  )
  const primary = (label: string, next: AccountState) => (
    <Button label={label} onClick={() => go(next)} />
  )
  const form = (
    children: ReactNode,
    label: string,
    onSubmit: () => void,
    unavailableReason?: string,
  ) => (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (!unavailableReason) onSubmit()
      }}
    >
      {children}
      <Button
        type="submit"
        disabled={Boolean(unavailableReason)}
        aria-describedby={unavailableReason}
        label={label}
      />
    </form>
  )
  const mail = (
    <TextField
      type="email"
      autoComplete="off"
      required
      label={t.email}
      value={email}
      onChange={setEmail}
    />
  )
  const pass = (label: string) => (
    <TextField
      type="password"
      autoComplete="off"
      required
      label={label}
      value={password}
      onChange={setPassword}
    />
  )
  const guest = (
    <a data-return="" href={href('screens-learning--home')}>
      {t.guest}
    </a>
  )
  let title: keyof AccountCopy, body: ReactNode
  switch (state) {
    case 'login':
    case 'invalidLogin':
    case 'limited':
    case 'storageDenied': {
      title = 'login'
      body = (
        <>
          <p>{t.loginBody}</p>
          {state === 'invalidLogin' && <p role="alert">{t.invalid}</p>}
          {state === 'limited' && (
            <p role="status" id={waitMessage}>
              {t.limited}
            </p>
          )}
          {form(
            <>
              {mail}
              {pass(t.password)}
              <label data-account-choice="">
                <input
                  type="checkbox"
                  checked={trusted}
                  disabled={state === 'storageDenied'}
                  onChange={(e) => setTrusted(e.target.checked)}
                />
                {t.trust}
              </label>
              <p>
                {state === 'storageDenied' ? t.unavailableTrust : t.trustHelp}
              </p>
            </>,
            t.login,
            () => {
              setFromSettings(false)
              go(kind === 'family' ? 'confirm' : 'individual')
            },
            state === 'limited' ? waitMessage : undefined,
          )}
          <div data-account-actions="">
            {secondary(t.register, 'register')}
            {secondary(t.recover, 'recover')}
            {guest}
          </div>
        </>
      )
      break
    }
    case 'register':
    case 'recover':
      title = state === 'register' ? 'register' : 'recover'
      body = (
        <>
          <p>{state === 'register' ? t.policy : t.sentBody}</p>
          {form(mail, t.requestLink, () =>
            go(state === 'register' ? 'verifyPending' : 'resetPending'),
          )}
          {guest}
        </>
      )
      break
    case 'verifyPending':
    case 'resetPending':
      title = 'sent'
      body = (
        <>
          <p>{t.sentBody}</p>
          {primary(t.openLink, state === 'verifyPending' ? 'verify' : 'reset')}
          <Button
            variant="secondary"
            label={t.resend}
            onClick={() => setNotice('resent')}
          />
        </>
      )
      break
    case 'expiredLink':
      title = 'expiredLink'
      body = primary(t.requestLink, 'recover')
      break
    case 'reset':
    case 'verify':
      title = state === 'reset' ? 'reset' : 'activate'
      body = form(
        <>
          {pass(t.newPassword)}
          {state === 'verify' && (
            <Select
              label={t.kind}
              value={kind}
              onChange={setKind}
              options={[
                { value: 'individual', label: t.individual },
                { value: 'family', label: t.family },
              ]}
            />
          )}
        </>,
        t[title],
        () => {
          if (state === 'reset') {
            go('login')
            setNotice('resetDone')
          } else {
            setFromSettings(false)
            setNames([])
            go(kind === 'family' ? 'emptyProfiles' : 'individual')
          }
        },
      )
      break
    case 'confirm':
    case 'security':
      title = state === 'confirm' ? 'confirm' : 'security'
      body = (
        <>
          <p>{state === 'confirm' ? t.confirmBody : t.revokeBody}</p>
          {form(
            pass(t.password),
            state === 'confirm' ? t.confirm : t.revoke,
            () => {
              if (state === 'confirm')
                go(names.length ? 'profiles' : 'emptyProfiles')
              else {
                go(kind === 'individual' ? 'individual' : 'family')
                setNotice('revoked')
              }
            },
          )}
          {secondary(
            t.cancel,
            fromSettings
              ? kind === 'individual'
                ? 'individual'
                : 'family'
              : 'login',
          )}
        </>
      )
      break
    case 'profiles':
    case 'emptyProfiles':
      title = 'picker'
      body = (
        <>
          <p>{names.length ? t.pickerBody : t.noProfiles}</p>
          <ul data-account-list="">
            {names.map((n) => (
              <li key={n}>
                <Button
                  label={n}
                  variant="secondary"
                  onClick={() => {
                    setActive(n)
                    go('family')
                  }}
                />
              </li>
            ))}
          </ul>
          {primary(t.create, 'create')}
        </>
      )
      break
    case 'create':
      title = 'create'
      body = (
        <>
          {form(
            <TextField
              label={t.alias}
              required
              value={alias}
              onChange={setAlias}
            />,
            t.create,
            () => {
              const name = alias.trim()
              if (!name || names.includes(name)) {
                setNotice('otherAlias')
                return
              }
              setNames([...names, name])
              setAlias('')
              go('profiles')
            },
          )}
          {secondary(t.cancel, 'profiles')}
        </>
      )
      break
    case 'individual':
    case 'family':
    case 'trusted':
      title = 'settings'
      body = (
        <>
          <h2>
            {t.active} · {active}
          </h2>
          <p>{state === 'individual' ? t.individualBody : t.familyBody}</p>
          <p>
            {t.device} · {trusted ? t.trusted : t.untrusted}
          </p>
          <div data-account-actions="">
            {state !== 'individual' && (
              <Button
                label={t.manage}
                onClick={() => {
                  setFromSettings(true)
                  go('confirm')
                }}
              />
            )}
            <Button
              variant="secondary"
              label={t.security}
              onClick={() => {
                setFromSettings(true)
                go('security')
              }}
            />
            <Confirmation
              cancel={t.cancel}
              title={t.exitTitle}
              description={t.exitBody}
              action={t.logout}
              onConfirm={() => {
                setTrusted(false)
                go('loggedOut')
              }}
            />
          </div>
        </>
      )
      break
    case 'expired':
    case 'denied':
      title = state === 'expired' ? 'session' : 'permission'
      body = (
        <>
          <p>{state === 'expired' ? t.sessionBody : t.permissionBody}</p>
          {primary(t.reauth, 'login')}
          {guest}
        </>
      )
      break
    case 'loggedOut':
      title = 'loggedOut'
      body = (
        <>
          <p>{t.outBody}</p>
          {guest}
          {secondary(t.login, 'login')}
        </>
      )
      break
    case 'incomplete':
    case 'logoutPending':
      title = state === 'incomplete' ? 'incomplete' : 'pending'
      body = (
        <>
          <p role="status">
            {state === 'incomplete' ? t.incompleteBody : t.pendingBody}
          </p>
          {primary(t.reconnect, 'loggedOut')}
          <details data-control="disclosure">
            <summary>{t.guest}</summary>
            <p>{t.question}</p>
            {form(
              <TextField
                label={t.answer}
                required
                value={guestAnswer}
                onChange={(v) => {
                  setGuestAnswer(v)
                  setGuestFeedback(false)
                }}
              />,
              t.checkAnswer,
              () => setGuestFeedback(true),
            )}
            {guestFeedback && (
              <p role="status">
                {guestAnswer.trim() === '8' ? t.feedback : t.again}
              </p>
            )}
          </details>
        </>
      )
      break
  }
  return (
    <Scene title={title} locale={locale} note={t.demo} notice={notice}>
      {body}
    </Scene>
  )
}
