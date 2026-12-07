import { useId, useState, type ReactNode } from 'react'
import { Layers } from 'lucide-react'
import { learnerCopy } from '../locales/learner'
import type { Locale } from '../locales'
import {
  learnerRoutes,
  type LearnerLinks,
  type LearnerSection,
  type Destination,
} from '../design-system/learner/navigation'
import { Button } from './base/Button'
import '../design-system/styles/learner.css'

export type HeaderProps = {
  page: LearnerSection | 'playground' | 'exercises'
  locale: Locale
  onLanguageChange: (locale: Locale) => void
  links?: LearnerLinks
  profileLabel?: string
  appearanceControl?: ReactNode
}

export function Header({
  page,
  locale,
  onLanguageChange,
  links,
  profileLabel,
  appearanceControl,
}: HeaderProps) {
  const t = learnerCopy[locale]
  const target = { ...learnerRoutes, ...links }
  const current =
    page === 'playground' ? 'lab' : page === 'exercises' ? 'library' : page
  const id = useId()
  const [open, setOpen] = useState(false)
  const navLink = (destination: Destination) => (
    <a
      key={destination}
      href={target[destination]}
      aria-current={
        current === destination
          ? 'page'
          : destination === 'library' && current === 'exercise'
            ? 'location'
            : undefined
      }
    >
      {destination === 'account' && profileLabel
        ? profileLabel
        : t[destination]}
    </a>
  )
  return (
    <header data-header="">
      <a
        data-wordmark=""
        href={target.home}
        aria-label={'AlgoLab · ' + t.home}
        aria-current={current === 'home' ? 'page' : undefined}
      >
        <span data-brand-symbol="">
          <Layers aria-hidden="true" />
        </span>
        AlgoLab
      </a>
      <button
        type="button"
        data-mobile-menu=""
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
      >
        {t.navigation}
      </button>
      <div data-header-items={open ? 'open' : 'closed'} id={id}>
        <nav aria-label={t.navigation} data-learner-nav="">
          {(['academy', 'lab', 'library'] as const).map(navLink)}
          <details data-nav-more="">
            <summary>{t.more}</summary>
            <div>
              {(['training', 'progress', 'account'] as const).map(navLink)}
            </div>
          </details>
        </nav>
        <div data-shell-tools="">
          <div role="group" aria-label={t.language} data-languages="">
            {(['pl', 'en'] as const).map((language) => (
              <Button
                key={language}
                variant="secondary"
                label={language.toUpperCase()}
                lang={language}
                pressed={locale === language}
                onClick={() => onLanguageChange(language)}
              />
            ))}
          </div>
          {appearanceControl}
        </div>
      </div>
    </header>
  )
}
