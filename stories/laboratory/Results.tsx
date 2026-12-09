import { Button } from '../../src/components/base/Button'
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
        <Button
          variant="outline"
          onClick={() => onState('saved')}
          label={t.retry}
        />
      )}
      {state === 'conflict' && (
        <>
          <p>{t.draftComparison}</p>
          <Button
            variant="outline"
            onClick={() => onVersion(false)}
            label={t.localVersion}
          />
          <Button
            variant="outline"
            onClick={() => onVersion(true)}
            label={t.serverVersion}
          />
        </>
      )}
    </details>
  )
}
type ResultsProps = {
  provenance?: string
  summary?: string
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
  provenance,
  summary,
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
      <h2 data-view-heading="" tabIndex={-1}>
        {summary ?? t.summary}
      </h2>
      {cases && (
        <>
          <p data-local-status="">{t.local}</p>
          <details data-labor-provenance="">
            <summary>{t.localMeaning}</summary>
            <p>{t.provenance}</p>
          </details>
        </>
      )}
      {provenance && <p data-labor-footer="">{provenance}</p>}
      {stale && (
        <p key={locale} role="status" data-caution="">
          {t.stale}
        </p>
      )}
      {!cases && <p>{t.newCheck}</p>}
      <div data-labor-actions="">
        <Button disabled={!available} onClick={onCheck} label={t.checkNow} />
        <Button variant="outline" onClick={onEdit} label={t.edit} />
      </div>
      {!available && (
        <>
          <p>{t.sampleVerdict}</p>
          <Button variant="outline" onClick={onRestore} label={t.restore} />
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
                      <code>
                        {markers
                          ? JSON.stringify(c.input)
                          : c.input || t.emptyInput}
                      </code>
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
                  <Button
                    variant="outline"
                    disabled={stale}
                    label={t.replay + ' · ' + (i + 1)}
                    onClick={() => onReplay(c.input)}
                  />
                )}
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  )
}
