import { useEffect, useState, useSyncExternalStore } from 'react'
import { Header } from './components/Header'
import { catalogs, readLocale, saveLocale, type Locale } from './locales'
import { pageFromHash } from './routes'
import { SectionScreen } from './screens/SectionScreen'

function subscribe(listener: () => void) {
  window.addEventListener('hashchange', listener)
  return () => window.removeEventListener('hashchange', listener)
}
const currentPage = () => pageFromHash(window.location.hash)

export default function App() {
  const page = useSyncExternalStore(subscribe, currentPage)
  const [locale, setLocale] = useState(readLocale)
  useEffect(() => {
    document.documentElement.lang = locale
    document.title = catalogs[locale].pages[page].title + ' · Pudełkowo'
  }, [page, locale])
  function changeLanguage(next: Locale) {
    setLocale(next)
    saveLocale(next)
  }
  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-8">
      <Header page={page} locale={locale} onLanguageChange={changeLanguage} />
      <SectionScreen page={page} locale={locale} />
    </div>
  )
}
