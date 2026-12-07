import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Locale } from '../../src/locales'
import { MemoryBox } from '../../src/components/product/MemoryBox'
import { ProgramOutput } from '../../src/components/product/ProgramOutput'
import { letters } from '../../src/components/product/step'
import { Button } from '../../src/components/base/Button'
import { copy } from './journey-copy'
import {
  programs,
  addition,
  operations,
  comparisons,
  arrange,
  simulate,
  recognize,
  caseResults,
  type Row,
  type Box,
} from './program'

export type Layout = 'sentence' | 'blocks' | 'listing'
export type Draft = { rows: readonly Row[]; input: string }
const samples: Record<Row[0], Row> = {
  'Wczytaj do': ['Wczytaj do', 'A'],
  Ustaw: ['Ustaw', 'B', '2'],
  Zwiększ: addition,
  Zmniejsz: ['Zmniejsz', 'B', '1'],
  'Wypisz pudełko': ['Wypisz pudełko', 'B'],
  Jeżeli: programs.F3[1]!,
  'Skocz do': ['Skocz do', 'end'],
}
export function Workbench({
  locale,
  layout,
  draft,
  onDraft,
  onStart,
  onCheck,
  active,
  availability,
  retry,
}: {
  locale: Locale
  layout: Layout
  draft: Draft
  onStart: () => void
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
    [checked, setChecked] = useState(false)
  const [selected, select] = useState(0),
    [editing, edit] = useState<number | null>(null)
  const root = useRef<HTMLDivElement>(null),
    focusLine = useRef(false),
    drag = useRef<number | null>(null)
  const { frames, fault } = useMemo(
      () => simulate(rows, Number(input)),
      [rows, input],
    ),
    cursor = Math.min(index, frames.length - 1)
  const frame = frames[cursor]!,
    previous = frames[cursor - 1],
    executed = previous?.next
  const end = frame.next === null,
    busy = availability !== 'ready'
  function rewind() {
    setIndex(0)
    setRunning(false)
    setPaused(false)
    setChecked(false)
  }
  function change(next: readonly Row[]) {
    rewind()
    onDraft({ rows: next, input })
  }
  function restructure(order: number[], next: number) {
    select(next)
    edit(null)
    focusLine.current = true
    change(arrange(rows, order))
  }
  const indices = rows.map((_, i) => i)
  function move(from: number, to: number) {
    if (to < 0 || to >= rows.length || from === to) return
    const order = [...indices]
    order.splice(from, 1)
    order.splice(to, 0, from)
    restructure(order, to)
  }
  function insert(at: number) {
    const order = [...indices]
    order.splice(at, 0, -1)
    restructure(order, at)
  }
  useLayoutEffect(() => {
    if (!focusLine.current) return
    focusLine.current = false
    const button = root.current?.querySelector<HTMLElement>(
      '[data-line="' + selected + '"] .line-number, [data-empty-add]',
    )
    button?.focus()
  }, [rows, selected])
  useEffect(() => {
    if (!running) return
    if (!active || end) {
      setRunning(false)
      return
    }
    const timer = setTimeout(() => setIndex((i) => i + 1), 310)
    return () => clearTimeout(timer)
  }, [running, cursor, active, end])
  function describe() {
    if (!previous || !executed) return ''
    const [op, key, source] = rows[executed - 1]!,
      box = key as Box
    const dest =
      frame.next === null ? t('finished') : t('line') + ' ' + frame.next
    if (end && fault) return t(fault)
    if (op === 'Jeżeli')
      return t(frame.branch ? 'conditionTrue' : 'conditionFalse') + ' ' + dest
    if (op === 'Skocz do') return dest
    if (op === 'Wypisz pudełko')
      return t('printed') + ' ' + frame.boxes[box] + '.'
    const amount = previous.boxes[source as Box] ?? source
    const first =
      op === 'Zwiększ'
        ? t('added').replace('{n}', String(amount))
        : op === 'Zmniejsz'
          ? t('subtracted').replace('{n}', String(amount))
          : t(op === 'Ustaw' ? 'assigned' : 'readBox')
    return (
      first.replace('{b}', box) +
      '. ' +
      t('changeValue')
        .replace('{old}', String(previous.boxes[box]))
        .replace('{new}', String(frame.boxes[box]))
    )
  }
  const effect = describe()
  function sentence(row: Row, i: number) {
    const [op] = row
    function fragment(
      j: number,
      label: string,
      choices?: readonly string[],
      display = (value: string) => value,
    ) {
      const value = row[j]!
      const name = label + ' ' + (i + 1)
      function update(v: string) {
        const updated = [...row] as [Row[0], ...string[]]
        updated[j] = v
        change(
          rows.map((r, n) =>
            n === i ? (j === 0 ? samples[v as Row[0]] : updated) : r,
          ),
        )
      }
      if (i === selected && editing === j) {
        const common = {
          autoFocus: true,
          'aria-label': name,
          onBlur: () => edit(null),
          onKeyDown: (e: React.KeyboardEvent) => {
            if (e.key === 'Escape' || e.key === 'Enter') {
              edit(null)
              root.current
                ?.querySelector<HTMLElement>(
                  '[data-line="' + i + '"] .line-number',
                )
                ?.focus()
            }
          },
        }
        if (choices)
          return (
            <select
              {...common}
              value={value}
              onChange={(e) => {
                update(e.target.value)
                edit(null)
                focusLine.current = true
              }}
            >
              {!choices.includes(value) && (
                <option value={value}>{t('missingTarget')}</option>
              )}
              {choices.map((v) => (
                <option key={v} value={v}>
                  {v === 'end' ? t('endOption') : display(v)}
                </option>
              ))}
            </select>
          )
        return (
          <span
            className="source-editor"
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) edit(null)
            }}
          >
            <input
              {...common}
              onBlur={undefined}
              className="number-source"

              size={5}
              value={value}
              onFocus={(e) => e.target.select()}
              onChange={(e) => update(e.target.value)}
            />
            <select
              aria-label={t('sourceBox') + ' ' + (i + 1)}
              value={letters.includes(value as Box) ? value : ''}
              onChange={(e) => {
                update(e.target.value)
                edit(null)
                focusLine.current = true
              }}
            >
              <option value="" disabled>
                {t('sourceBox')}
              </option>
              {letters.map((b) => (
                <option key={b}>{b}</option>
              ))}
            </select>
          </span>
        )
      }
      return (
        <button
          className="fragment"
          aria-label={name + ' · ' + display(value)}
          onClick={() => {
            select(i)
            edit(j)
          }}
        >
          {display(value) || '…'}
        </button>
      )
    }
    const targets = [...indices.map((n) => String(n + 1)), 'end']
    const target = (j: number) =>
      fragment(
        j,
        t(j === 1 ? 'target' : j === 4 ? 'yes' : 'no'),
        targets,
        (v) =>
          v === 'end'
            ? t('programEnd')
            : targets.includes(v)
              ? t('toLine') + ' ' + v
              : t('missingTarget'),
      )
    const cmp = (v: string) =>
      t(
        (
          [
            'less',
            'atMost',
            'equal',
            'different',
            'greater',
            'atLeast',
          ] as const
        )[comparisons.indexOf(v as (typeof comparisons)[number])]!,
      )
    return (
      <>
        {fragment(0, t('instruction'), operations)}{' '}
        {op === 'Skocz do' ? (
          target(1)
        ) : (
          <>
            {fragment(1, t('target'), letters)}{' '}
            {op === 'Jeżeli' ? (
              <>
                {fragment(2, t('compare'), comparisons, cmp)}{' '}
                {fragment(3, t('source'))}, {t('goTo')} {target(4)}.{' '}
                {t('otherwise')} {target(5)}.
              </>
            ) : ['Ustaw', 'Zwiększ', 'Zmniejsz'].includes(op) ? (
              <>
                {t(op === 'Ustaw' ? 'toValue' : 'byValue')}{' '}
                {fragment(2, t('source'))}
              </>
            ) : null}
          </>
        )}
      </>
    )
  }
  return (
    <div ref={root} className="workshop" data-example={recognize(rows, input)}>
      <h1>{t('program')}</h1>
      <p>{t('programTask')}</p>
      <small>{t('sim')}</small>
      {busy ? (
        <>
          <p>{t(availability === 'preparing' ? 'preparing' : 'unavailable')}</p>
          <Button label={t('retry')} onClick={retry} />
        </>
      ) : (
        <>
          <section className={'editor ' + layout}>
            <h2>{t('rows')}</h2>
            {rows.map((row, i) => (
              <div
                className="program-line"
                data-line={i}
                key={i}
                data-selected={i === selected}
                data-executed={executed === i + 1}
                aria-current={frame.next === i + 1 ? 'step' : undefined}
                draggable
                onDragStart={(e) => {
                  drag.current = i
                  e.dataTransfer.setData('text/plain', String(i))
                }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault()
                  if (drag.current !== null) move(drag.current, i)
                  drag.current = null
                }}
                onKeyDown={(e) => {
                  if (e.altKey && ['ArrowDown', 'ArrowUp'].includes(e.key)) {
                    e.preventDefault()
                    move(i, i + (e.key === 'ArrowDown' ? 1 : -1))
                  }
                }}
              >
                <button
                  className="line-number"
                  aria-label={t('line') + ' ' + (i + 1)}
                  aria-pressed={i === selected}
                  onClick={() => {
                    select(i)
                    edit(null)
                  }}
                >
                  {i + 1}
                </button>
                <span className="sentence">{sentence(row, i)}</span>
                {executed === i + 1 && (
                  <small className="line-effect">{effect}</small>
                )}
                {frame.next === i + 1 && (
                  <small className="next-line">{t('nextLine')}</small>
                )}
              </div>
            ))}
            <div className="row-tools">
              {rows.length > 0 ? (
                <>
                  <small>
                    {t('line')} {selected + 1}
                  </small>
                  <button onClick={() => insert(selected + 1)}>
                    {t('after')} {selected + 1}
                  </button>
                  <button
                    aria-label={t('up')}
                    disabled={selected === 0}
                    onClick={() => move(selected, selected - 1)}
                  >
                    ↑
                  </button>
                  <button
                    aria-label={t('down')}
                    disabled={selected === rows.length - 1}
                    onClick={() => move(selected, selected + 1)}
                  >
                    ↓
                  </button>
                  <button
                    onClick={() =>
                      restructure(
                        indices.filter((i) => i !== selected),
                        Math.max(0, Math.min(selected, rows.length - 2)),
                      )
                    }
                  >
                    {t('remove')} {selected + 1}
                  </button>
                </>
              ) : (
                <button data-empty-add="" onClick={() => insert(0)}>
                  {t('add')}
                </button>
              )}
            </div>
          </section>
          <div className="actions">
            {(['step', 'run', 'stop', 'reset'] as const).map((action) => (
              <Button
                key={action}
                label={t(action)}
                disabled={
                  action === 'stop'
                    ? !running
                    : action === 'reset'
                      ? false
                      : end || running
                }
                onClick={() => {
                  if (action === 'step' || action === 'run') onStart()
                  if (action === 'step') {
                    setPaused(false)
                    setIndex(cursor + 1)
                  }
                  if (action === 'run') {
                    setPaused(false)
                    setRunning(true)
                  }
                  if (action === 'stop') {
                    setRunning(false)
                    setPaused(true)
                  }
                  if (action === 'reset') {
                    rewind()
                    if (!rows.length) {
                      onDraft({ rows: programs.F1, input: '4' })
                      select(0)
                    }
                  }
                }}
              />
            ))}
          </div>
          <dl className="boxes">
            {letters.map((b) => (
              <MemoryBox
                key={b}
                letter={b}
                value={frame.boxes[b]}
                previous={previous?.boxes[b]}
                locale={locale}
              />
            ))}
          </dl>
          <p role="status">
            {paused
              ? t('stopped')
              : end
                ? t(rows.length ? (fault ?? 'finished') : 'empty')
                : effect || t('ready')}
          </p>
          <label>
            {t('input')}{' '}
            <select
              value={input}
              onChange={(e) => {
                rewind()
                onDraft({ rows, input: e.target.value })
              }}
            >
              {['0', '2', '4'].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>{' '}
            · {t('consumed')}: {frame.consumed}/1
          </label>
          <ProgramOutput locale={locale} value={frame.output} />
          <Button
            label={t('test')}
            disabled={!rows.length || running}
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
      )}
    </div>
  )
}
