import { ArrowLeft, Eye, EyeOff } from 'lucide-react'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Button } from '../../src/components/base/Button'
import { TextField } from '../../src/components/base/TextField'
import { accountCopy } from '../../stories/account/copy'
import type { Locale } from '../../src/locales'
import {
  exampleAddress,
  learnerEmail,
  newEmail,
  parentEmail,
} from './accountFixtures'
import { copy } from './journey-copy'

type Mode = 'login' | 'register' | 'recover'

export function AccountEntry({
  locale,
  mode,
  initialEmail,
  onAddress,
  onSubmit,
  samplePassword,
  back,
  alternate,
  recover,
  privateEntry,
  trust,
  onTrust,
  trustDenied,
}: {
  locale: Locale
  mode: Mode
  initialEmail: string
  onAddress: (address: string) => void
  samplePassword?: (address: string) => string
  onSubmit: (address: string, password: string) => boolean
  back: ReactNode
  alternate: ReactNode
  recover?: ReactNode
  privateEntry?: boolean
  trust: boolean
  onTrust: (value: boolean) => void
  trustDenied: boolean
}) {
  const t = copy(locale)
  const account = accountCopy[locale]
  const [address, setAddress] = useState(initialEmail)
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const [error, setError] = useState<
    'invalidAddress' | 'passwordRequired' | 'invalidLogin'
  >()
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
  }, [])
  const trustHint = useId()
  const login = mode === 'login'
  const title = login
    ? t('signIn')
    : mode === 'register'
      ? t('signUp')
      : account.recover
  function editAddress(next: string) {
    setAddress(next)
    onAddress(exampleAddress(next) ?? '')
    onTrust(false)
    setError(undefined)
  }
  function fillSample(value: string) {
    editAddress(value)
    if (samplePassword) setPassword(samplePassword(value))
  }
  return (
    <section data-account-scene="" data-credential-scene="">
      <nav data-access-back="">
        <ArrowLeft aria-hidden="true" size={18} />
        {back}
      </nav>
      <div data-account-panel="">
        <header>
          <h1 ref={heading} tabIndex={-1}>
            {title}
          </h1>
          {privateEntry && login && <p>{t('privateSignIn')}</p>}
          {mode !== 'login' && (
            <p>{t(mode === 'register' ? 'signUpBody' : 'recoverHelp')}</p>
          )}
        </header>
        <form
          noValidate
          autoComplete="off"
          onSubmit={(event) => {
            event.preventDefault()
            const normalized = exampleAddress(address)
            const form = event.currentTarget
            if (!normalized) {
              setError('invalidAddress')
              form.querySelector('input')?.focus()
              return
            }
            if ((login && !password) || !onSubmit(normalized, password)) {
              setError(password ? 'invalidLogin' : 'passwordRequired')
              const input = form.elements.namedItem('password')
              if (input instanceof HTMLInputElement) {
                input.focus()
                input.select()
              }
            }
          }}
        >
          <TextField
            name="email"
            type="email"
            inputMode="email"
            autoComplete="off"
            required
            label={t('email')}
            value={address}
            onChange={editAddress}
            placeholder="ola@example.test"
            hint={t('addressHint')}
            error={error === 'invalidAddress' ? t(error) : undefined}
          />
          {login && (
            <>
              <div data-password-field="">
                <TextField
                  name="password"
                  type={visible ? 'text' : 'password'}
                  required
                  label={t('password')}
                  value={password}
                  autoComplete="off"
                  onChange={(next) => {
                    setPassword(next)
                    setError(undefined)
                  }}
                  error={
                    error && error !== 'invalidAddress' ? t(error) : undefined
                  }
                />
                <Button
                  iconOnly
                  label={t(visible ? 'hidePassword' : 'showPassword')}
                  variant="ghost"
                  icon={visible ? <EyeOff /> : <Eye />}
                  onClick={() => setVisible(!visible)}
                />
                <span data-recovery-link="">{recover}</span>
              </div>
              <div data-device-choice="">
                <label data-account-choice="">
                  <input
                    type="checkbox"
                    checked={trust}
                    disabled={trustDenied}
                    aria-describedby={trustHint}
                    onChange={(event) => onTrust(event.target.checked)}
                  />
                  {account.trust}
                </label>
                <small id={trustHint}>
                  {trustDenied ? account.unavailableTrust : account.trustHelp}
                </small>
              </div>
            </>
          )}
          <Button
            type="submit"
            label={
              login
                ? title
                : t(mode === 'register' ? 'sendActivation' : 'sendRecovery')
            }
          />
        </form>
        <p data-access-divider="">
          {mode !== 'recover' && t(login ? 'noAccount' : 'haveAccount')}{' '}
          {alternate}
        </p>
      </div>
      <details data-sample-details="">
        <summary>{t('demoDetails')}</summary>
        <div>
          {(mode === 'register' ? [newEmail] : [learnerEmail, parentEmail]).map(
            (value) => (
              <Button
                key={value}
                variant="secondary"
                label={t(
                  value === newEmail
                    ? 'sampleAddress'
                    : value === learnerEmail
                      ? 'sampleLearner'
                      : 'sampleParent',
                )}
                onClick={() => fillSample(value)}
              />
            ),
          )}
        </div>
      </details>
    </section>
  )
}
