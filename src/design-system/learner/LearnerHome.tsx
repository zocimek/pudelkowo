import { useState, type ReactNode } from 'react'
import { BookOpen, LibraryBig } from 'lucide-react'
import { catalogs, type Locale } from '../../locales'
import { assemblyCopy } from '../../locales/assembly'
import { learnerCopy } from '../../locales/learner'
import { Button } from '../../components/base/Button'
import { learnerRoutes, type LearnerLinks } from './navigation'
import { TrayFigure } from './TrayFigure'

export function LearnerHome({
  locale,
  returning = false,
  activity,
  links,
  publicNavigation = false,
}: {
  locale: Locale
  returning?: boolean
  activity?: { title: string; href: string; illustration?: ReactNode }
  publicNavigation?: boolean
  links?: LearnerLinks
}) {
  const t = learnerCopy[locale]
  const instruction = assemblyCopy[locale]
  const href = { ...learnerRoutes, ...links }
  const [stepped, setStepped] = useState(false)
  return (
    <div data-learning-scene="">
      <header>
        <h1 tabIndex={-1}>{returning ? t.returnTitle : t.welcome}</h1>
        <p>{returning ? t.returnText : t.guest}</p>
      </header>
      {returning ? (
        <section data-learner-hero="" data-resume="">
          <div>
            <p data-meta="">{t.recent}</p>
            <h2>{activity?.title ?? t.trays}</h2>
            {!activity && <p>{t.trayIntro}</p>}
            <a data-link-action="primary" href={activity?.href ?? href.lab}>
              {t.resume}
            </a>
          </div>
          {activity ? activity.illustration : <TrayFigure locale={locale} />}
        </section>
      ) : (
        <section data-learner-hero="">
          <div>
            <h2>
              <code lang={locale}>
                {instruction.operations.add} A {instruction.by} 1
              </code>
            </h2>
            <p>{t.welcomeText}</p>
            <div data-learner-actions="">
              <Button
                label={stepped ? t.reset : t.step}
                onClick={() => setStepped(!stepped)}
              />
              <a href={href.lab}>
                {publicNavigation
                  ? catalogs[locale].pages.playground.title
                  : t.startLab}
              </a>
            </div>
          </div>
          <div key={locale} data-first-step="" aria-live="polite">
            <b>A = {stepped ? '3' : '2'}</b>
            {stepped && <p>{t.changed}</p>}
          </div>
        </section>
      )}
      {!publicNavigation && (
        <section>
          <h2>{t.explore}</h2>
          <ul data-learning-list="" data-explore="">
            {(['academy', 'library'] as const).map((dest) => (
              <li key={dest}>
                <a href={href[dest]}>
                  {dest === 'academy' ? (
                    <BookOpen aria-hidden="true" />
                  ) : (
                    <LibraryBig aria-hidden="true" />
                  )}
                  {t[dest]}
                </a>
                <p>{dest === 'academy' ? t.academyText : t.libraryText}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
