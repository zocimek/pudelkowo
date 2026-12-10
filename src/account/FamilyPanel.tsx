import { useEffect, useRef, useState } from 'react'
import { Button } from '../components/base/Button'
import { Confirmation } from '../components/base/Confirmation'
import { Select } from '../components/base/Select'
import { TextField } from '../components/base/TextField'
import { accountCopy } from '../locales/account'
import { familyCopy } from '../locales/family'
import type { Locale } from '../locales'
import { canonicalAlias, type AliasProfile } from '../api/family-access/client'
import { ActionForm, PasswordForm } from './ActionForm'
import type { Session } from './session'

function Picker({
  locale,
  profiles,
  account,
  concealed,
}: {
  locale: Locale
  profiles: AliasProfile[]
  account: Session
  concealed: boolean
}) {
  const t = familyCopy[locale]
  const common = accountCopy[locale]
  const [alias, setAlias] = useState('')
  const [invalid, setInvalid] = useState(false)
  const [choice, setChoice] = useState('')
  if (concealed) return null
  return (
    <>
      {profiles.length ? (
        <ActionForm
          label={t.enter}
          t={common}
          failure={t.failure}
          action={() => account.selectAlias(choice)}
          disabled={!choice}
        >
          <Select
            label={t.picker}
            value={choice}
            options={[
              { value: '', label: t.picker },
              ...profiles.map(({ profileId, alias }) => ({
                value: profileId,
                label: alias,
              })),
            ]}
            onChange={setChoice}
          />
        </ActionForm>
      ) : (
        <p>{t.empty}</p>
      )}
      <ActionForm
        label={t.add}
        t={common}
        failure={t.failure}
        success={t.added}
        action={() => {
          const value = canonicalAlias(alias)
          if (!value) {
            setInvalid(true)
            return
          }
          return account.createAlias(value).then((outcome) => {
            if (outcome === 'success') setAlias('')
            return outcome
          })
        }}
      >
        <TextField
          label={t.alias}
          name="alias"
          value={alias}
          onChange={(value) => {
            setAlias(value)
            setInvalid(false)
          }}
          autoComplete="off"
          required
          hint={invalid ? undefined : t.aliasHint}
          error={invalid ? t.aliasHint : undefined}
        />
      </ActionForm>
    </>
  )
}

export function FamilyPanel({
  locale,
  view,
  account,
  elevated,
  concealed,
}: {
  locale: Locale
  view: NonNullable<ReturnType<Session['getState']>['family']>
  account: Session
  elevated: boolean
  concealed: boolean
}) {
  const t = familyCopy[locale]
  const common = accountCopy[locale]
  const [prompt, setPrompt] = useState<'picker' | 'security' | null>(null)
  const panel = useRef<HTMLDivElement>(null)
  const passwordInput = () =>
    panel.current?.querySelector(
      'input[type=password]',
    ) as HTMLInputElement | null
  useEffect(() => {
    if (elevated) passwordInput()?.focus()
  }, [elevated])

  return (
    <div
      ref={panel}
      hidden={concealed}
      data-family-controls=""
      data-settings-card=""
      data-settings-family=""
    >
      {!concealed && !elevated && prompt !== 'security' && (
        <h2>{common.familyAccess}</h2>
      )}
      {!concealed && view.notice && (
        <p role="alert">{t.failure[view.notice]}</p>
      )}
      {elevated ? (
        <>
          {!concealed && <p>{common.revokeHint}</p>}
          <PasswordForm
            key="revoke"
            t={common}
            label={common.revoke}
            action={account.revoke}
            success={common.revoked}
            failure={t.failure}
            concealed={concealed}
          />
          {!concealed && (
            <div>
              <Button
                label={t.back}
                variant="secondary"
                onClick={() => {
                  setPrompt(null)
                  account.dismissSecurity()
                }}
              />
            </div>
          )}
        </>
      ) : prompt === 'security' ? (
        <>
          {!concealed && (
            <>
              <h2>{common.security}</h2>
              <p>{t.securityDescription}</p>
            </>
          )}
          <PasswordForm
            key="security"
            label={common.confirm}
            t={common}
            failure={t.failure}
            action={account.confirm}
            concealed={concealed}
          />
        </>
      ) : view.profile ? (
        <>
          {prompt === 'picker' ? (
            <PasswordForm
              key="switch"
              label={t.openPicker}
              t={common}
              failure={t.failure}
              action={account.confirmPicker}
              concealed={concealed}
            />
          ) : !concealed ? (
            <div data-settings-family-action="">
              <Confirmation
                title={t.switchQuestion}
                description={t.switchDescription}
                action={t.switch}
                focusKey="switch-learner"
                cancel={common.cancel}
                onConfirm={() => setPrompt('picker')}
                focusAfterConfirm={passwordInput}
              />
            </div>
          ) : null}
        </>
      ) : view.loading ? (
        !concealed && <p role="status">{t.loading}</p>
      ) : !view.profiles ? (
        <>
          {!concealed && <p>{t.locked}</p>}
          <PasswordForm
            key="open"
            label={t.openPicker}
            t={common}
            failure={t.failure}
            action={account.confirmPicker}
            concealed={concealed}
          />
        </>
      ) : null}
      {!elevated && prompt !== 'security' && view.profiles && (
        <Picker
          locale={locale}
          profiles={view.profiles}
          account={account}
          concealed={concealed}
        />
      )}
      {!concealed && !elevated && prompt !== 'security' && !view.loading && (
        <div data-settings-family-action="">
          <Confirmation
            title={t.securityQuestion}
            description={t.securityDescription}
            action={common.security}
            focusKey="account-security"
            cancel={common.cancel}
            onConfirm={() => setPrompt('security')}
            focusAfterConfirm={passwordInput}
          />
        </div>
      )}
    </div>
  )
}
