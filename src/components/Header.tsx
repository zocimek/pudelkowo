import { catalogs, type Locale } from '../locales'
import { sections, type Page } from '../routes'
import { Button } from './base/Button'

export type HeaderProps = {
  page: Page
  locale: Locale
  onLanguageChange: (locale: Locale) => void
}

export function Header({ page, locale, onLanguageChange }: HeaderProps) {
  const messages = catalogs[locale]
  return (
    <header
      data-header=""
      className="flex flex-wrap items-center justify-between gap-lab-group"
    >
      <a href="#/playground">Pudełkowo</a>
      <nav aria-label={messages.nav} className="flex gap-lab-group">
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
          >
            {messages.pages[section].title}
          </a>
        ))}
      </nav>
      <div
        role="group"
        aria-label={messages.language}
        className="flex gap-lab-group"
      >
        {(['pl', 'en'] as const).map((language) => (
          <Button
            key={language}
            label={language.toUpperCase()}
            lang={language}
            pressed={language === locale}
            onClick={() => onLanguageChange(language)}
          />
        ))}
      </div>
    </header>
  )
}
