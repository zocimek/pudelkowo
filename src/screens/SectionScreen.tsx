import { catalogs, type Locale } from '../locales'
import type { Page } from '../routes'

export function SectionScreen({
  page,
  locale,
}: {
  page: Page
  locale: Locale
}) {
  const { title, description } = catalogs[locale].pages[page]
  return (
    <main
      data-section-screen=""
      className="grid items-center gap-learning sm:grid-cols-[1fr_auto]"
    >
      <div className="grid gap-lab-subgroup">
        <h1>{title}</h1>
        <p>{description}</p>
        {page === 'missing' && (
          <a data-return="" href="#/playground">
            {catalogs[locale].back}
          </a>
        )}
      </div>
      <div
        aria-hidden="true"
        className="flex gap-lab-group sm:grid sm:grid-cols-2"
      >
        {(['A', 'B', 'C', 'D'] as const).map((letter) => (
          <span key={letter} data-decoration={letter}>
            {letter}
          </span>
        ))}
      </div>
    </main>
  )
}
