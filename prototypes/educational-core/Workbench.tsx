import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Locale } from '../../src/locales'
import { Lab } from '../../src/components/patterns/Lab'
import { MemoryBox } from '../../src/components/product/MemoryBox'
import { ProgramOutput } from '../../src/components/product/ProgramOutput'
import { InstructionRow } from '../../src/components/product/InstructionRow'
import { StepSummary } from '../../src/components/product/StepSummary'
import { letters } from '../../src/components/product/step'
import { Button } from '../../src/components/base/Button'
import { copy } from './journey-copy'
import {
  programs,
  addition,
  operations,
  recognize,
  trace,
  caseResults,
  type Row,
} from './program'

export type Layout = 'sentence' | 'blocks' | 'listing'
export type Draft = { rows: readonly Row[]; input: string }
const samples: Record<Row[0], Row> = {
  'Wczytaj do': ['Wczytaj do', 'A'],
  Zwiększ: addition,
  'Wypisz pudełko': ['Wypisz pudełko', 'B'],
  Jeżeli: programs.F3[1]!,
  'Skocz do': ['Skocz do', '2'],
}
export function Workbench({
  locale,
  layout,
  draft,
  onDraft,
  onCheck,
  active,
  availability,
  retry,
}: {
  locale: Locale
  layout: Layout
  draft: Draft
  onDraft: (d: Draft) => void
  onCheck: (passing: number, total: number) => void
  active: boolean
  availability: string
  retry: () => void
}) {
  const t = copy(locale),
    { rows, input } = draft
  const [index, setIndex] = useState(0),
    [running, setRunning] = useState(false),
    [paused, setPaused] = useState(false),
    [checked, setChecked] = useState(false),
    [selected, setSelected] = useState(0)
  const root = useRef<HTMLDivElement>(null),
    focusAfter = useRef<number | null>(null)
  const card = recognize(rows, input),
    frames = trace(card ?? 'F1', Number(input))
  const cursor = Math.min(index, frames.length - 1),
    frame = frames[cursor]!,
    prior = frames[cursor - 1],
    end = cursor === frames.length - 1
  const busy = availability === 'preparing' || availability === 'unavailable'
  const enabled = !!card && !busy && !end
  function rewind() {
    setIndex(0)
    setRunning(false)
    setPaused(false)
    setChecked(false)
  }
  function change(d: Draft) {
    rewind()
    onDraft(d)
  }
  useEffect(() => {
    if (!running) return
    if (!active || end) {
      setRunning(false)
      return
    }
    const timer = window.setTimeout(() => setIndex((i) => i + 1), 650)
    return () => clearTimeout(timer)
  }, [running, cursor, end, active])
  useLayoutEffect(() => {
    if (focusAfter.current === null) return
    const i = focusAfter.current
    focusAfter.current = null
    const row = root.current?.querySelectorAll('fieldset')[i]
    const next =
      row?.querySelector<HTMLElement>('select,button') ??
      root.current?.querySelector<HTMLElement>('[data-add]')
    next?.focus()
  }, [rows])
  function insert(at: number) {
    const result = [...rows]
    result.splice(at, 0, addition)
    setSelected(at)
    focusAfter.current = at
    change({ ...draft, rows: result })
  }
  function replace(i: number, row: Row) {
    change({ ...draft, rows: rows.map((r, j) => (i === j ? row : r)) })
  }
  function control(
    i: number,
    j: number,
    label: string,
    values: readonly string[],
  ) {
    const row = rows[i]!
    return (
      <select
        aria-label={label + ' ' + (i + 1)}
        value={row[j]}
        onChange={(e) => {
          if (j === 0) replace(i, samples[e.target.value as Row[0]])
          else {
            const [op, ...args] = row
            args[j - 1] = e.target.value
            replace(i, [op, ...args])
          }
        }}
      >
        {values.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    )
  }
  const status = busy
    ? availability === 'preparing'
      ? 'preparing'
      : 'unavailable'
    : !rows.length
      ? 'empty'
      : !card
        ? 'outside'
        : end
          ? card === 'F5'
            ? 'invalid'
            : card === 'F6'
              ? 'limit'
              : 'finished'
          : paused
            ? 'stopped'
            : 'ready'
  return (
    <div ref={root}>
      <Lab
        prompt={t('program')}
        action={
          <>
            <small>{t('sim')}</small>
            <p>{t('programTask')}</p>
            <div className="actions">
              <Button
                label={t('step')}
                disabled={!enabled || running}
                onClick={() => {
                  setPaused(false)
                  setIndex(cursor + 1)
                }}
              />
              <Button
                label={t('run')}
                disabled={!enabled || running}
                onClick={() => {
                  setPaused(false)
                  setRunning(true)
                }}
              />
              <Button
                label={t('stop')}
                disabled={!running}
                onClick={() => {
                  setRunning(false)
                  setPaused(true)
                }}
              />
              <Button
                label={t('reset')}
                onClick={() => {
                  if (!card) change({ rows: programs.F1, input: '4' })
                  else rewind()
                }}
              />
            </div>
            <p>{running ? t('run') : t(status)}</p>
            {busy && <Button label={t('retry')} onClick={retry} />}
          </>
        }
        summary={
          <StepSummary
            locale={locale}
            observation={
              card && prior && prior.next
                ? {
                    previous: prior,
                    current: frame,
                    executed: {
                      line: prior.next,
                      name: rows[prior.next - 1]![0],
                    },
                    program: rows.map((r) => r.join(' ')),
                  }
                : null
            }
          />
        }
        input={
          <label>
            {t('input')}{' '}
            <select
              value={input}
              onChange={(e) => change({ ...draft, input: e.target.value })}
            >
              {['0', '2', '4'].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>{' '}
            · {t('consumed')}: {frame.consumed}/1
          </label>
        }
        memory={
          <section>
            <h2>{t('memory')}</h2>
            <dl className="boxes">
              {letters.map((letter) => (
                <MemoryBox
                  key={letter}
                  locale={locale}
                  letter={letter}
                  value={frame.boxes[letter]}
                  previous={prior?.boxes[letter]}
                />
              ))}
            </dl>
          </section>
        }
        editor={
          <section className={'editor ' + layout}>
            <h2>{t('rows')}</h2>
            {rows.map((row, i) => {
              const op = row[0]
              return (
                <InstructionRow
                  key={i}
                  locale={locale}
                  line={i + 1}
                  executed={prior?.next === i + 1}
                  next={!!card && frame.next === i + 1}
                  onRemove={() => {
                    const adjacent = Math.max(0, Math.min(i, rows.length - 2))
                    setSelected(adjacent)
                    focusAfter.current = adjacent
                    change({ ...draft, rows: rows.filter((_, j) => i !== j) })
                  }}
                >
                  {layout === 'listing' && (
                    <button
                      aria-expanded={selected === i}
                      onClick={() => setSelected(i)}
                    >
                      {row.join(' ')} · {t('edit')}
                    </button>
                  )}
                  {(layout !== 'listing' || selected === i) && (
                    <div className="operands">
                      {control(i, 0, t('instruction'), operations)}
                      {control(
                        i,
                        1,
                        op === 'Wypisz pudełko' || op === 'Jeżeli'
                          ? t('source')
                          : t('target'),
                        op === 'Skocz do'
                          ? ['1', '2', '3', '4', '5', '6', '7']
                          : letters,
                      )}
                      {op === 'Zwiększ' && (
                        <> o {control(i, 2, t('source'), letters)}</>
                      )}
                      {op === 'Jeżeli' && (
                        <>
                          {' '}
                          = {control(i, 2, t('compare'), ['0', '2', '4'])}{' '}
                          {t('yes')}{' '}
                          {control(i, 3, t('yes'), [
                            '1',
                            '2',
                            '3',
                            '4',
                            '5',
                            '6',
                            '7',
                          ])}{' '}
                          {t('no')}{' '}
                          {control(i, 4, t('no'), [
                            '1',
                            '2',
                            '3',
                            '4',
                            '5',
                            '6',
                            '7',
                          ])}
                        </>
                      )}
                    </div>
                  )}
                  <button onClick={() => insert(i + 1)}>
                    {t('after')} {i + 1}
                  </button>
                </InstructionRow>
              )
            })}
            <button data-add="" onClick={() => insert(rows.length)}>
              {t('add')}
            </button>
          </section>
        }
        output={<ProgramOutput locale={locale} value={frame.output} />}
        trace={
          <>
            <Button
              label={t('test')}
              disabled={!card || busy || running}
              onClick={() => {
                setChecked(true)
                const cases = caseResults(rows)
                onCheck(cases.filter((r) => r.passed).length, cases.length)
              }}
            />
            {checked && (
              <ul>
                {caseResults(rows).map((r) => (
                  <li key={r.input}>
                    {t('input')}: {r.input} · {t('expected')}: {r.expected} ·{' '}
                    {t('actual')}: {r.output || '∅'} ·{' '}
                    {t(r.passed ? 'good' : 'bad')}
                  </li>
                ))}
              </ul>
            )}
          </>
        }
      />
    </div>
  )
}
