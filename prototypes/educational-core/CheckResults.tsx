import type { Locale } from '../../src/locales'
import { copy } from './journey-copy'
import type { caseResults } from './program'

export function CheckResults({
  locale,
  cases,
  stale,
  trace,
}: {
  locale: Locale
  cases: ReturnType<typeof caseResults>
  stale: boolean
  trace: (input: string) => void
}) {
  const t = copy(locale)
  const count = cases.filter((c) => c.passed).length
  const first = cases.findIndex((c) => !c.passed)
  return (
    <section className="check-results" aria-labelledby="case-summary">
      <h2 id="case-summary" aria-live="polite">
        {t(
          count === 0 ? 'passedNone' : count === 1 ? 'passedOne' : 'passedMany',
        ).replace('{n}', String(count))}
      </h2>
      {stale && (
        <p className="stale-notice" role="status">
          {t('staleResults')}
        </p>
      )}
      <table>
        <thead>
          <tr>
            <th>{t('input')}</th>
            <th>{t('actual')}</th>
            <th>{t('shouldPrint')}</th>
            <th>{t('caseStatus')}</th>
          </tr>
        </thead>
        <tbody>
          {cases.map((c, i) => (
            <tr key={c.input} data-case={c.input} data-first={i === first}>
              <th scope="row">
                <small aria-hidden="true">{t('input')}</small>
                {c.input}
              </th>
              <td>
                <small aria-hidden="true">{t('actual')}</small>
                {c.output === '' ? t('noOutput') : c.output}
              </td>
              <td>
                <small aria-hidden="true">{t('shouldPrint')}</small>
                {c.expected}
              </td>
              <td>
                <strong>
                  {c.passed ? '✓' : '×'} {t(c.passed ? 'good' : 'bad')}
                </strong>
                {i === first && (
                  <small className="difference">{t('firstMismatch')}</small>
                )}
                {!c.passed && (
                  <button
                    disabled={stale}
                    aria-label={
                      t('traceCase') + ' · ' + t('input') + ' ' + c.input
                    }
                    onClick={() => trace(c.input)}
                  >
                    {t('traceCase')}
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
