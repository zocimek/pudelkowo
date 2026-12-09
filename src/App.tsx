import {
  Activity,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { LearnerShell } from './design-system/learner/LearnerShell'
import { LearnerHome } from './design-system/learner/LearnerHome'
import { catalogs, type Locale } from './locales'
import {
  applyAppearance,
  readAppearance,
  saveAppearance,
  readLocale,
  saveLocale,
} from './localePreference'
import type { Appearance } from './design-system/learner/navigation'
import { accessHref, guestReturnHref, pageFromHash } from './routes'
import { SectionScreen } from './screens/SectionScreen'

function subscribe(listener: () => void) {
  window.addEventListener('hashchange', listener)
  return () => window.removeEventListener('hashchange', listener)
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
const currentHash = () => window.location.hash

export default function App() {
  const hash = useSyncExternalStore(subscribe, currentHash)
  const page = pageFromHash(hash)
  const inAccess = page === 'access'
  const individualAccessEnabled =
    import.meta.env.VITE_INDIVIDUAL_ACCESS === 'true'
  const guestHash = inAccess ? guestReturnHref(hash) : hash
  const guestPage = pageFromHash(guestHash)
  const [locale, setLocale] = useState(readLocale)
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
    document.documentElement.lang = locale
    document.title = catalogs[locale].pages[page].title + ' · AlgoLab'
  }, [page, locale])
  function changeLanguage(next: Locale) {
    setLocale(next)
    setSessionOnly(!saveLocale(next))
  }
  return (
    <LearnerShell
      publicNavigation
      section={sectionByPage[page]}
      links={
        individualAccessEnabled
          ? { account: inAccess ? hash : accessHref(hash) }
          : undefined
      }
      appearance={appearance}
      onAppearanceChange={changeAppearance}
      locale={locale}
      onLocaleChange={changeLanguage}
    >
      {(sessionOnly || sessionTheme) && (
        <div role="status">
          {sessionOnly && <p>{catalogs[locale].sessionLanguage}</p>}
          {sessionTheme && <p>{catalogs[locale].sessionTheme}</p>}
        </div>
      )}
      {inAccess && (
        <SectionScreen
          page="access"
          locale={locale}
          returnLink={{
            href: guestHash,
            label: catalogs[locale].continueAsGuest,
          }}
        />
      )}
      <Activity mode={inAccess ? 'hidden' : 'visible'}>
        {guestPage === 'home' ? (
          <LearnerHome locale={locale} publicNavigation />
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
