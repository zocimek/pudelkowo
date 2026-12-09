import { catalogs, type Locale } from '../locales'
import type { Page } from '../routes'

export function SectionScreen({
  page,
  locale,
  returnLink,
}: {
  page: Page
  locale: Locale
  returnLink?: { href: string; label: string }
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
        {returnLink && (
          <a data-return="" href={returnLink.href}>
            {returnLink.label}
          </a>
        )}
      </div>
    </section>
  )
}
