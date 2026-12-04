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
    <main className="mt-8 grid items-center gap-8 rounded-3xl bg-[#e6edfb] p-7 sm:mt-12 sm:grid-cols-[1fr_auto] sm:p-14">
      <div>
        <h1 className="text-4xl font-black tracking-tight sm:text-6xl">
          {title}
        </h1>
        <p className="mt-4 max-w-lg text-lg">{description}</p>
        {page === 'missing' && (
          <a className="control mt-4 bg-white" href="#/playground">
            {catalogs[locale].back}
          </a>
        )}
      </div>
      <div aria-hidden="true" className="flex gap-2 sm:grid sm:grid-cols-2">
        {['A', 'B', 'C', 'D'].map((box) => (
          <span className="toy-block" key={box}>
            {box}
          </span>
        ))}
      </div>
    </main>
  )
}
