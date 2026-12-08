import { useState } from 'react'
import { ArrowUpRight, BookOpen, Layers3 } from 'lucide-react'
import { Select } from '../../src/components/base/Select'
import { TextField } from '../../src/components/base/TextField'
import { learningCopy } from './copy'
import type { Locale } from '../../src/locales'
export type LibraryEntry = {
  name: string
  detail: string
  kind: 'single' | 'scenario'
  href: string
}
export function LibraryCatalog({
  locale,
  entries,
  emptyMessage,
}: {
  locale: Locale
  entries: LibraryEntry[]
  emptyMessage?: string
}) {
  const t = learningCopy[locale]
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState('all')
  const rows = entries.filter(
    (row) =>
      (kind === 'all' || kind === row.kind) &&
      row.name
        .toLocaleLowerCase(locale)
        .includes(query.trim().toLocaleLowerCase(locale)),
  )
  return (
    <div data-learning-scene="">
      <header>
        <h1>{t.sectionLibrary}</h1>
        <p>{t.browse}</p>
      </header>
      <section data-learning-panel="" data-library="">
        <div data-library-filters="">
          <TextField label={t.find} value={query} onChange={setQuery} />
          <Select
            label={t.filter}
            value={kind}
            onChange={setKind}
            options={(['all', 'single', 'scenario'] as const).map((value) => ({
              value,
              label: t[value],
            }))}
          />
        </div>
        <ul data-learning-list="">
          {rows.map((row) => (
            <li key={row.href}>
              <a data-library-material="" href={row.href}>
                <span data-material-icon="">
                  {row.kind === 'single' ? (
                    <BookOpen aria-hidden="true" />
                  ) : (
                    <Layers3 aria-hidden="true" />
                  )}
                </span>
                <span>
                  <small>{t[row.kind]}</small>
                  <strong>{row.name}</strong>
                </span>
                <ArrowUpRight aria-hidden="true" />
              </a>
              <p>{row.detail}</p>
            </li>
          ))}
        </ul>
        {rows.length === 0 && (
          <p role="status">
            {!entries.length && emptyMessage ? emptyMessage : t.none}
          </p>
        )}
      </section>
    </div>
  )
}
