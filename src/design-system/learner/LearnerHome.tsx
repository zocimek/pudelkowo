import { useEffect, useRef, useState, type ReactNode } from 'react'
import { BookOpen, LibraryBig } from 'lucide-react'
import { catalogs, type Locale } from '../../locales'
import { assemblyCopy } from '../../locales/assembly'
import { learnerCopy } from '../../locales/learner'
import { Button } from '../../components/base/Button'
import { learnerRoutes, type LearnerLinks } from './navigation'
import { MemoryBox } from '../../components/product/MemoryBox'
import { TrayFigure } from './TrayFigure'

export function LearnerHome({
  locale,
  returning = false,
  activity,
  links,
  publicNavigation = false,
  lessonHref,
}: {
  locale: Locale
  returning?: boolean
  activity?: { title: string; href: string; illustration?: ReactNode }
  publicNavigation?: boolean
  links?: LearnerLinks
  lessonHref?: string
}) {
  const t = learnerCopy[locale]
  const instruction = assemblyCopy[locale]
  const href = { ...learnerRoutes, ...links }
  const [stepped, setStepped] = useState(false)
  const lessonNext = stepped && lessonHref !== undefined
  const lessonLink = useRef<HTMLAnchorElement>(null)
  useEffect(() => {
    if (lessonNext) lessonLink.current?.focus()
  }, [lessonNext])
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
              {lessonNext && (
                <a
                  ref={lessonLink}
                  data-link-action="primary"
                  href={lessonHref}
                >
                  {t.startLesson}
                </a>
              )}
              <Button
                label={stepped ? t.reset : t.step}
                variant={lessonNext ? 'secondary' : undefined}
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
            <dl data-memory-grid="">
              <MemoryBox
                letter="A"
                value={stepped ? 3 : 2}
                previous={stepped ? 2 : undefined}
                locale={locale}
              />
            </dl>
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
