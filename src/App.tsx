import { useEffect, useState, useSyncExternalStore } from 'react'
import { LearnerShell } from './design-system/learner/LearnerShell'
import { LearnerHome } from './design-system/learner/LearnerHome'
import { catalogs, type Locale } from './locales'
import { readLocale, saveLocale } from './localePreference'
import { pageFromHash } from './routes'
import { SectionScreen } from './screens/SectionScreen'

function subscribe(listener: () => void) {
  window.addEventListener('hashchange', listener)
  return () => window.removeEventListener('hashchange', listener)
}
const sectionByPage = {
  home: 'home',
  academy: 'academy',
  account: 'account',
  training: 'training',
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
      section={sectionByPage[page]}
      locale={locale}
      onLocaleChange={changeLanguage}
    >
      {sessionOnly && <p role="status">{catalogs[locale].sessionLanguage}</p>}
      {page === 'home' ? (
        <LearnerHome locale={locale} />
      ) : (
        <SectionScreen page={page} locale={locale} />
      )}
    </LearnerShell>
  )
}
