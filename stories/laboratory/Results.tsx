import { useState } from 'react'
import type { Locale } from '../../src/locales'
import { labText } from './copy'
import type { Case, SaveState } from './fixtures'

export function DraftStatus({
  locale,
  state,
  onState,
  onVersion,
}: {
  locale: Locale
  state: SaveState
  onState: (s: SaveState) => void
  onVersion: (remote: boolean) => void
}) {
  const t = labText[locale]
  return (
    <details data-labor-save="">
      <summary>{t[state]}</summary>
      <p>{state === 'memory' ? t.memoryNote : t.saveNote}</p>
      {state === 'saveError' && (
        <button type="button" onClick={() => onState('saved')}>
          {t.retry}
        </button>
      )}
      {state === 'conflict' && (
        <>
          <p>{t.draftComparison}</p>
          <button type="button" onClick={() => onVersion(false)}>
            {t.localVersion}
          </button>
          <button type="button" onClick={() => onVersion(true)}>
            {t.serverVersion}
          </button>
        </>
      )}
    </details>
  )
}
type ResultsProps = {
  locale: Locale
  cases: Case[] | null
  stale: boolean
  available: boolean
  onCheck: () => void
  onReplay: (input: string) => void
  onEdit: () => void
  onRestore: () => void
}
export function Results({
  locale,
  cases,
  stale,
  available,
  onCheck,
  onReplay,
  onEdit,
  onRestore,
}: ResultsProps) {
  const t = labText[locale]
  const [markers, setMarkers] = useState(false)
  const exact = (value: string) => (
    <pre data-output="">
      {markers ? value.replaceAll(' ', '·').replaceAll('\n', '↵\n') : value}
    </pre>
  )
  return (
    <section data-labor-anatomy="results">
      <h2>{t.summary}</h2>
      <p>
        {t.local} · {t.provenance}
      </p>
      {stale && (
        <p role="status" data-caution="">
          {t.stale}
        </p>
      )}
      {!cases && <p>{t.newCheck}</p>}
      <div data-labor-actions="">
        <button
          type="button"
          data-main-action=""
          disabled={!available}
          onClick={onCheck}
        >
          {t.checkNow}
        </button>
        <button type="button" onClick={onEdit}>
          {t.edit}
        </button>
      </div>
      {!available && (
        <>
          <p>{t.sampleVerdict}</p>
          <button type="button" onClick={onRestore}>
            {t.restore}
          </button>
        </>
      )}
      {cases && (
        <>
          <label data-space-toggle="">
            <input
              type="checkbox"
              checked={markers}
              onChange={(e) => setMarkers(e.target.checked)}
            />
            {t.whitespace}
          </label>
          {markers && <p>{t.spacesHelp}</p>}
          <ol data-labor-cases="">
            {cases.map((c, i) => (
              <li key={i} data-case-state={c.result}>
                <h3>
                  {t.exampleCase} {i + 1} · {t[c.result]}
                </h3>
                <dl>
                  <div>
                    <dt>{t.input}</dt>
                    <dd>
                      <code>{JSON.stringify(c.input)}</code>
                    </dd>
                  </div>
                  <div>
                    <dt>{t.expected}</dt>
                    <dd>{exact(c.expected)}</dd>
                  </div>
                  {c.actual !== null && (
                    <div>
                      <dt>{t.actual}</dt>
                      <dd>{exact(c.actual)}</dd>
                    </div>
                  )}
                </dl>
                {c.result === 'failed' && (
                  <button
                    type="button"
                    disabled={stale}
                    aria-label={t.replay + ' · ' + (i + 1)}
                    onClick={() => onReplay(c.input)}
                  >
                    {t.replay}
                  </button>
                )}
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  )
}
