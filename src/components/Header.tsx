import { catalogs, type Locale } from '../locales'
import { sections, type Page } from '../routes'

type Props = {
  page: Page
  locale: Locale
  onLanguageChange: (locale: Locale) => void
}

export function Header({ page, locale, onLanguageChange }: Props) {
  const messages = catalogs[locale]
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-300 py-4">
      <a
        href="#/playground"
        className="flex items-center gap-2 text-2xl font-black tracking-tight"
      >
        <span aria-hidden="true" className="brand-block">
          ••
        </span>
        Pudełkowo
      </a>
      <nav
        aria-label={messages.nav}
        className="order-last flex w-full flex-wrap gap-1 sm:order-none sm:w-auto"
      >
        {sections.map((section) => (
          <a
            key={section}
            href={'#/' + section}
            aria-current={
              page === section
                ? 'page'
                : page === 'exercise' && section === 'exercises'
                  ? 'location'
                  : undefined
            }
            className="control aria-[current]:bg-indigo-100 aria-[current]:text-indigo-900"
          >
            {messages.pages[section].title}
          </a>
        ))}
      </nav>
      <div
        role="group"
        aria-label={messages.language}
        className="flex rounded-xl border border-stone-300 bg-white p-0.5"
      >
        {(['pl', 'en'] as const).map((language) => (
          <button
            key={language}
            lang={language}
            aria-pressed={language === locale}
            className="control aria-pressed:bg-indigo-800 aria-pressed:text-white"
            onClick={() => onLanguageChange(language)}
          >
            {language.toUpperCase()}
          </button>
        ))}
      </div>
    </header>
  )
}
