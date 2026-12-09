import {
  Activity,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { LearnerShell } from './design-system/learner/LearnerShell'
import { LearnerHome } from './design-system/learner/LearnerHome'
import { catalogs, type Locale } from './locales'
import {
  applyAppearance,
  guestLocaleKey,
  readAppearance,
  saveAppearance,
  readLocale,
  saveLocale,
} from './localePreference'
import type { Appearance } from './design-system/learner/navigation'
import {
  accessHref,
  accessMode,
  accessToken,
  guestReturnHref,
  pageFromHash,
  scrubAccessToken,
} from './routes'
import { SectionScreen } from './screens/SectionScreen'
import { Button } from './components/base/Button'
import { AccessScreen } from './account/AccessScreen'
import { createSession } from './account/session'
import { createPreferenceStore } from './profile-preferences/preferenceStore'
import {
  ProfileLanguage,
  ProfileLanguageFeedback,
} from './profile-preferences/ProfileLanguage'
import { accountCopy } from './locales/account'
import type { ChallengeAction } from './api/individual-access/client'

function useAppRoute(enabled: boolean) {
  function readRoute() {
    const source = window.location.hash
    return {
      hash: scrubAccessToken(source),
      token: enabled ? accessToken(source) : null,
    }
  }
  const [route, setRoute] = useState(readRoute)
  useLayoutEffect(() => {
    function scrub(hash: string) {
      if (hash !== window.location.hash) {
        window.history.replaceState(window.history.state, '', hash)
      }
    }
    function onHashChange() {
      const source = window.location.hash
      const hash = scrubAccessToken(source)
      const token = enabled ? accessToken(source) : null
      setRoute((previous) =>
        previous.hash === hash && token === null ? previous : { hash, token },
      )
      scrub(hash)
    }
    scrub(scrubAccessToken(window.location.hash))
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [enabled])
  return route
}

const sectionByPage = {
  home: 'home',
  exercises: 'library',
  playground: 'lab',
  progress: 'progress',
  exercise: 'exercise',
  missing: 'missing',
  access: 'account',
} as const

export default function App() {
  const individualAccessEnabled =
    import.meta.env.VITE_INDIVIDUAL_ACCESS === 'true' && window.isSecureContext
  const familyAccessEnabled =
    individualAccessEnabled && import.meta.env.VITE_FAMILY_ACCESS === 'true'
  const { hash, token } = useAppRoute(individualAccessEnabled)
  const page = pageFromHash(hash)
  const inAccess = page === 'access'
  const [account] = useState(() => createSession(familyAccessEnabled))
  const accountState = useSyncExternalStore(account.subscribe, account.getState)
  useEffect(() => {
    if (individualAccessEnabled) return account.start()
  }, [account, individualAccessEnabled])
  const [completed, setCompleted] = useState<ChallengeAction | null>(null)
  const mode = accessMode(hash)

  const guestHash = inAccess ? guestReturnHref(hash) : hash
  const guestPage = pageFromHash(guestHash)
  const [guestLocale, setGuestLocale] = useState(readLocale)
  const [preferences] = useState(() => createPreferenceStore(account))
  const preferenceSnapshot = useSyncExternalStore(
    preferences.subscribe,
    preferences.getSnapshot,
  )
  useEffect(() => preferences.start(), [preferences])
  const profilePreferences =
    accountState.status === 'active' ? preferenceSnapshot : null
  const profileLanguageAvailable =
    profilePreferences && !profilePreferences.accessDenied
  const locale = profilePreferences?.locale ?? guestLocale
  const feedback = profilePreferences?.feedback
  const saving =
    feedback?.status === 'pending' && feedback.operation.kind === 'save'
  const exiting = accountState.status === 'exiting'
  const [appearance, setAppearance] = useState(readAppearance)
  const [sessionTheme, setSessionTheme] = useState(false)
  const previous = useRef(hash)
  useEffect(() => {
    if (previous.current !== hash) {
      previous.current = hash
      document.querySelector<HTMLElement>('[data-learner-main] h1')!.focus()
    }
  }, [hash])
  useEffect(() => applyAppearance(appearance), [appearance])
  function changeAppearance(next: Appearance) {
    setAppearance(next)
    setSessionTheme(!saveAppearance(next))
  }
  const [sessionOnly, setSessionOnly] = useState(false)
  useEffect(() => {
    function refreshGuestLocale(event: StorageEvent) {
      if (event.key === guestLocaleKey) {
        setGuestLocale(readLocale())
        setSessionOnly(false)
      }
    }
    window.addEventListener('storage', refreshGuestLocale)
    return () => window.removeEventListener('storage', refreshGuestLocale)
  }, [])
  useLayoutEffect(() => {
    document.documentElement.lang = locale
    document.title = catalogs[locale].pages[page].title + ' · AlgoLab'
  }, [page, locale])
  function changeLanguage(next: Locale, interactive: boolean) {
    const binding = account.preferenceContext()
    if (
      binding &&
      binding !== 'suspended' &&
      !preferences.getSnapshot()?.accessDenied
    ) {
      preferences.save(next, interactive)
      return
    }
    setGuestLocale(next)
    setSessionOnly(!saveLocale(next))
  }
  // One-shot: set only when the learner retries a denial, cleared once the
  // retry resolves, so passive recovery never moves focus.
  const restoreLanguageFocus = useRef(false)
  useLayoutEffect(() => {
    if (!restoreLanguageFocus.current) return
    if (profileLanguageAvailable) {
      restoreLanguageFocus.current = false
      const active = document.activeElement
      if (!active || active === document.body)
        document
          .querySelector<HTMLElement>('[data-language-settings] summary')!
          .focus()
    } else if (feedback?.status !== 'pending') {
      restoreLanguageFocus.current = false
    }
  }, [profileLanguageAvailable, feedback])
  const preferenceFeedback = profilePreferences && (
    <ProfileLanguageFeedback
      locale={locale}
      feedback={feedback}
      accessDenied={profilePreferences.accessDenied}
      retry={() => {
        restoreLanguageFocus.current = profilePreferences.accessDenied === true
        preferences.retry()
      }}
    />
  )
  return (
    <LearnerShell
      publicNavigation
      section={sectionByPage[page]}
      links={
        individualAccessEnabled
          ? { account: inAccess ? accessHref(guestHash) : accessHref(hash) }
          : undefined
      }
      profileLabel={
        accountState.status === 'active'
          ? (accountState.family?.profile?.alias ?? accountCopy[locale].account)
          : undefined
      }
      appearance={appearance}
      onAppearanceChange={changeAppearance}
      locale={locale}
      onLocaleChange={changeLanguage}
      languagePending={saving || undefined}
    >
      {((sessionOnly && !profileLanguageAvailable) || sessionTheme) && (
        <div role="status">
          {sessionOnly && !profileLanguageAvailable && (
            <p>{catalogs[locale].sessionLanguage}</p>
          )}
          {sessionTheme && <p>{catalogs[locale].sessionTheme}</p>}
        </div>
      )}
      <div className="grid gap-lab-subgroup">
        <div
          aria-live="polite"
          aria-atomic="true"
          role={exiting ? 'status' : undefined}
        >
          {exiting && (
            <>
              <p>
                {accountState.exitMemoryOnly
                  ? accountCopy[locale].exitIncomplete
                  : accountCopy[locale].exitPending}
              </p>
              {accountState.exitMemoryOnly && (
                <p>
                  {accountState.exitTrustedDevice === true
                    ? accountCopy[locale].exitRestoreRiskTrusted
                    : accountState.exitTrustedDevice === false
                      ? accountCopy[locale].exitRestoreRiskUntrusted
                      : accountCopy[locale].exitRestoreRisk}
                </p>
              )}
            </>
          )}
        </div>
        {exiting && (
          <div>
            <Button
              label={accountCopy[locale].retry}
              variant="secondary"
              onClick={() => void account.revalidate()}
            />
          </div>
        )}
      </div>
      {inAccess &&
        (individualAccessEnabled ? (
          <AccessScreen
            mode={mode}
            token={token}
            completed={completed}
            onComplete={(completedMode) => {
              setCompleted(completedMode)
              account.credentialsChanged()
              window.location.replace(accessHref(guestHash))
            }}
            locale={locale}
            guestHref={guestHash}
            account={account}
            state={accountState}
            profileSettings={
              profileLanguageAvailable ? (
                <ProfileLanguage
                  locale={locale}
                  saving={saving}
                  open={preferences.open}
                  save={preferences.save}
                >
                  {preferenceFeedback}
                </ProfileLanguage>
              ) : (
                preferenceFeedback
              )
            }
            onLogout={() => {
              account.logout()
              setCompleted(null)
              window.location.replace(guestHash)
            }}
          />
        ) : (
          <SectionScreen
            page="access"
            locale={locale}
            returnLink={{
              href: guestHash,
              label: catalogs[locale].continueAsGuest,
            }}
          />
        ))}
      {!inAccess && preferenceFeedback}
      <Activity mode={inAccess ? 'hidden' : 'visible'}>
        {guestPage === 'home' ? (
          <div
            onKeyDown={(event) => {
              if (!event.repeat) void account.activity(event.nativeEvent)
            }}
            onPointerDown={(event) => void account.activity(event.nativeEvent)}
          >
            <LearnerHome locale={locale} publicNavigation />
          </div>
        ) : (
          <SectionScreen
            page={guestPage}
            locale={locale}
            returnLink={
              guestPage === 'missing'
                ? { href: '#/playground', label: catalogs[locale].back }
                : undefined
            }
          />
        )}
      </Activity>
    </LearnerShell>
  )
}
