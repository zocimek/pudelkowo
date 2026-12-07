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
    <section
      data-section-screen=""
      className="grid items-center gap-learning sm:grid-cols-[1fr_auto]"
    >
      <div className="grid gap-lab-subgroup">
        <h1 tabIndex={-1}>{title}</h1>
        <p>{description}</p>
        {page === 'missing' && (
          <a data-return="" href="#/playground">
            {catalogs[locale].back}
          </a>
        )}
      </div>
    </section>
  )
}
