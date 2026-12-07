import { useState, type CSSProperties } from 'react'
import type { Locale } from '../../src/locales'
import { Button } from '../../src/components/base/Button'
import { MemoryBox } from '../../src/components/product/MemoryBox'
import { ProgramOutput } from '../../src/components/product/ProgramOutput'
import { letters } from '../../src/components/product/step'
import { operations } from '../educational-core/program'
import { BlockRow } from './BlockRow'
import { copy, type Translate } from './copy'
import { effectOf, plain, useWorkshop, type Workshop as Model } from './model'

export type Direction = 'table' | 'notebook'

// One workshop composition for both proposals. The block layout and its
// behaviour are shared; each direction places and skins the regions in CSS.
export function Workshop({
  direction,
  locale,
  steps = 0,
}: {
  direction: Direction
  locale: Locale
  steps?: number
}) {
  const t = copy(locale)
  const w = useWorkshop(steps)
  const effect = effectOf(w, t)
  return (
    <div className="dd dd-workshop" data-direction={direction} lang={locale}>
      <header className="dd-bar">
        <span className="dd-brand">Pudełkowo</span>
        <h1>{t('workshop')}</h1>
      </header>
      <Boxes w={w} locale={locale} t={t} />
      {/* A acts on the boxes: Step sits on the table, before the program. */}
      {direction === 'table' && <Dock w={w} t={t} effect={effect} />}
      <section className="dd-program" aria-labelledby={direction + '-program'}>
        <h2 id={direction + '-program'}>{t('program')}</h2>
        <ol className="dd-blocks">
          {w.rows.map((_, line) => (
            <BlockRow
              key={w.keys[line]}
              w={w}
              line={line}
              t={t}
              effect={effect}
            />
          ))}
        </ol>
        {/* B keeps Step at the foot of the page it executes. */}
        {direction === 'notebook' && <Dock w={w} t={t} effect={effect} />}
      </section>
      <Palette w={w} t={t} />
      <div className="dd-console">
        <ProgramOutput locale={locale} value={w.frame.output} />
      </div>
    </div>
  )
}

function Boxes({ w, locale, t }: { w: Model; locale: Locale; t: Translate }) {
  // Point at the box that the selected or next instruction uses.
  const line = w.selected >= 0 ? w.selected + 1 : w.next
  const row = line ? w.rows[line - 1] : undefined
  const pointed = row && row[0] !== 'Skocz do' ? row[1] : undefined
  return (
    <section className="dd-table" aria-label={t('boxes')}>
      <dl
        className="dd-boxes"
        data-pointed={pointed}
        style={
          {
            '--dd-pointer': JSON.stringify(
              '▼ ' + t('points', { n: line ?? 0 }),
            ),
          } as CSSProperties
        }
      >
        {letters.map((letter) => (
          <MemoryBox
            key={letter}
            letter={letter}
            locale={locale}
            value={w.frame.boxes[letter]}
            previous={w.previous?.boxes[letter]}
          />
        ))}
      </dl>
    </section>
  )
}

function Palette({ w, t }: { w: Model; t: Translate }) {
  const [open, setOpen] = useState(false)
  return (
    <aside className="dd-palette" aria-label={t('palette')}>
      <button
        type="button"
        className="dd-add"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <span aria-hidden="true">＋</span> {t('add')}
      </button>
      <div className="dd-palette-list" data-open={open}>
        <h2>{t('palette')}</h2>
        <ul>
          {operations.map((op) => (
            <li key={op}>
              <button
                type="button"
                onClick={() => {
                  w.insert(op)
                  setOpen(false)
                }}
              >
                <span aria-hidden="true">＋</span> {op}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  )
}

function Dock({ w, t, effect }: { w: Model; t: Translate; effect: string }) {
  const done = w.executed
  const next = w.next
  return (
    <div className="dd-dock">
      <p role="status" className="dd-summary">
        {done && (
          <span className="dd-summary-done">
            <b>{done}.</b> {plain(w.rows[done - 1]!, t)}{' '}
            <span className="dd-summary-effect">{effect}</span>
          </span>
        )}
        <span className="dd-summary-next">
          {next ? (
            <>
              <b>{next}.</b> {plain(w.rows[next - 1]!, t)}
            </>
          ) : (
            t('finished')
          )}
        </span>
      </p>
      <div className="dd-controls">
        <Button label={t('step')} disabled={w.ended} onClick={w.step} />
        <Button label={t('reset')} disabled={!done} onClick={w.reset} />
      </div>
    </div>
  )
}
