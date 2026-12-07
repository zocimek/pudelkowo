import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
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
import { pageFromHash } from './routes'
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
} as const
const currentPage = () => pageFromHash(window.location.hash)

export default function App() {
  const page = useSyncExternalStore(subscribe, currentPage)
  const [locale, setLocale] = useState(readLocale)
  const [appearance, setAppearance] = useState(readAppearance)
  const [sessionTheme, setSessionTheme] = useState(false)
  const previous = useRef(page)
  useEffect(() => {
    if (previous.current !== page) {
      previous.current = page
      document.querySelector<HTMLElement>('[data-learner-main] h1')!.focus()
    }
  }, [page])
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
      {page === 'home' ? (
        <LearnerHome locale={locale} publicNavigation />
      ) : (
        <SectionScreen page={page} locale={locale} />
      )}
    </LearnerShell>
  )
}
