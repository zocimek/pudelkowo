import { useState } from 'react'
import { Button } from '../../src/components/base/Button'
import type { Locale } from '../../src/locales'
import { row, sentence } from '../laboratory/fixtures'
import { accountCopy } from './copy'
import { Scene, type NoticeKey } from './Scene'

export const continuityStates = [
  'drafts',
  'transfer',
  'conflict',
  'restore',
  'sync',
  'wrongProfile',
] as const
export type ContinuityState = (typeof continuityStates)[number]
const localRows = [row('read', 'r1'), row('add', 'r2')]
const versions = [localRows, [...localRows, row('print', 'r3')]]

export function ContinuityScene({
  locale,
  initial,
  href,
}: {
  locale: Locale
  href: (id: string) => string
  initial: ContinuityState
}) {
  const t = accountCopy[locale]
  const [view, setView] = useState(initial)
  const [selected, setSelected] = useState<number[]>([])
  const [notice, setNotice] = useState<NoticeKey | null>(null)
  const [version, setVersion] = useState(1)
  const [transferred, setTransferred] = useState<number[]>([])
  const names = [t.work, t.otherWork]
  const program = versions.map((rows) =>
    rows.map((item) => sentence(item, rows, locale)).join('\n'),
  )
  function go(next: ContinuityState) {
    setNotice(null)
    setView(next)
  }
  const title = (
    {
      drafts: 'continuity',
      transfer: 'import',
      conflict: 'conflict',
      restore: 'restore',
      sync: 'sync',
      wrongProfile: 'permission',
    } as const
  )[view]
  return (
    <Scene title={title} locale={locale} note={t.demo} notice={notice}>
      {view === 'drafts' && (
        <>
          <h2>{t.active} · Mika</h2>
          <ul data-account-list="">
            <li>
              <div>
                <h3>{t.work}</h3>
                <p>
                  {t.draft} · {t.local}
                </p>
              </div>
              <a
                data-return=""
                href={
                  href('screens-laboratory--build') +
                  '&args=profile:mika;saveState:saved'
                }
              >
                {t.inspect}
              </a>
            </li>
            {transferred.map((index) => (
              <li key={index}>
                {names[index]} · {t.imported}
              </li>
            ))}
          </ul>
          <details data-control="disclosure">
            <summary>{t.draft}</summary>
            <pre>{program[version]}</pre>
          </details>
          <div data-account-actions="">
            <Button label={t.import} onClick={() => go('transfer')} />
            <Button
              label={t.restore}
              variant="secondary"
              onClick={() => go('restore')}
            />
          </div>
        </>
      )}
      {view === 'transfer' && (
        <>
          <p>{t.importBody}</p>
          <p>{t.active} · Mika</p>
          <fieldset>
            <legend>{t.local}</legend>
            {names.map((n, index) => (
              <label key={n} data-account-choice="">
                <input
                  type="checkbox"
                  checked={selected.includes(index)}
                  disabled={transferred.includes(index)}
                  onChange={(e) =>
                    setSelected(
                      e.target.checked
                        ? [...selected, index]
                        : selected.filter((s) => s !== index),
                    )
                  }
                />
                {n}
              </label>
            ))}
          </fieldset>
          <Button
            label={t.import}
            disabled={!selected.length}
            onClick={() => {
              setTransferred([...new Set([...transferred, ...selected])])
              setSelected([])
              go('drafts')
              setNotice('imported')
            }}
          />
        </>
      )}
      {view === 'conflict' && (
        <>
          <p>{t.conflictBody}</p>
          <h2>{t.work}</h2>
          {[t.localVersion, t.accountVersion].map((name, i) => (
            <section key={name} data-account-version="">
              <h3>{name}</h3>
              <pre>{program[i]}</pre>
              <Button
                label={t.choose + ' · ' + name}
                variant="secondary"
                onClick={() => {
                  setVersion(i)
                  go('drafts')
                  setNotice('recovered')
                }}
              />
            </section>
          ))}
        </>
      )}
      {view === 'restore' && (
        <>
          <p>{t.recoverBody}</p>
          <h2>{t.work}</h2>
          <pre>{program[version]}</pre>
          <Button
            label={t.restore}
            onClick={() => {
              go('drafts')
              setNotice('recovered')
            }}
          />
        </>
      )}
      {view === 'sync' && (
        <>
          <h2>{t.work}</h2>
          <p role="status">{t.syncBody}</p>
          <Button
            label={t.ack}
            onClick={() => {
              go('drafts')
              setNotice('synced')
            }}
          />
        </>
      )}
      {view === 'wrongProfile' && (
        <>
          <p>{t.wrongProfile}</p>
          <a data-return="" href={href('screens-account--access')}>
            {t.profileReturn}
          </a>
        </>
      )}
    </Scene>
  )
}
