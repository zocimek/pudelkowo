import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { Locale } from '../../src/locales'
import { MemoryBox } from '../../src/components/product/MemoryBox'
import { ProgramOutput } from '../../src/components/product/ProgramOutput'
import { letters } from '../../src/components/product/step'
import { Button } from '../../src/components/base/Button'
import { copy } from './journey-copy'
import {
  programs,
  samples,
  replaceOperation,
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
  const blocks = layout === 'blocks'
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [dropAt, setDropAt] = useState<number | null>(null)
  const [dragging, setDragging] = useState(false)
  const [lineKeys, setLineKeys] = useState(() => rows.map((_, i) => i))
  const nextKey = useRef(rows.length)
  const [selection, select] = useState(blocks ? -1 : 0),
    [editing, edit] = useState<number | null>(null)
  const selected = blocks ? selection : Math.max(0, selection)
  const root = useRef<HTMLDivElement>(null),
    focusLine = useRef(false),
    drag = useRef<{ from: number } | { op: Row[0] } | null>(null)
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
  function restructure(
    order: number[],
    next: number,
    inserted: Row = addition,
  ) {
    setLineKeys(order.map((i) => (i === -1 ? nextKey.current++ : lineKeys[i]!)))
    select(next)
    edit(null)
    focusLine.current = true
    change(arrange(rows, order, inserted))
  }
  const indices = rows.map((_, i) => i)
  function move(from: number, to: number) {
    if (to < 0 || to >= rows.length || from === to) return
    const order = [...indices]
    order.splice(from, 1)
    order.splice(to, 0, from)
    restructure(order, to)
  }
  function insert(at: number, row: Row = addition) {
    setPaletteOpen(false)
    const order = [...indices]
    order.splice(at, 0, -1)
    restructure(order, at, row)
  }
  function beginDrag(
    e: React.DragEvent,
    payload: NonNullable<typeof drag.current>,
  ) {
    drag.current = payload
    setDragging(true)
    e.dataTransfer.effectAllowed = 'op' in payload ? 'copy' : 'move'
    e.dataTransfer.setData(
      'text/plain',
      'op' in payload ? payload.op : String(payload.from + 1),
    )
  }
  function finishDrag() {
    drag.current = null
    setDropAt(null)
    setDragging(false)
  }
  function drop(e: React.DragEvent, at: number) {
    const payload = drag.current
    if (!payload) return
    e.preventDefault()
    if ('op' in payload) insert(at, samples[payload.op])
    else move(payload.from, at - (payload.from < at ? 1 : 0))
    finishDrag()
  }
  function gap(at: number) {
    return (
      <div
        className="drop-gap"
        data-gap={at}
        data-over={dropAt === at}
        onDragOver={(e) => {
          if (drag.current) {
            e.preventDefault()
            setDropAt(at)
          }
        }}
        onDrop={(e) => drop(e, at)}
      >
        <span>{t('insertHere')}</span>
      </div>
    )
  }
  function blockPosition(e: React.DragEvent, i: number) {
    const bounds = e.currentTarget.getBoundingClientRect()
    return e.clientY < bounds.top + bounds.height / 2 ? i : i + 1
  }
  useLayoutEffect(() => {
    if (!focusLine.current) return
    focusLine.current = false
    const button = root.current?.querySelector<HTMLElement>(
      '[data-line="' + selected + '"] .line-number, [data-empty-add]',
    )
    if (button) button.focus()
    else if (blocks) {
      const palette =
        root.current?.querySelector<HTMLButtonElement>('.palette-toggle')
      if (palette?.offsetWidth) palette.focus()
      else
        root.current
          ?.querySelector<HTMLButtonElement>('.palette-options button')
          ?.focus()
    }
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
        let replacement: Row = updated
        if (j === 0) {
          const op = v as Row[0]
          replacement = blocks
            ? replaceOperation(row, op)
            : op === 'Jeżeli'
              ? programs.F3[1]!
              : samples[op]
        }
        const next = rows.map((r, n) => (n === i ? replacement : r))
        // The executed prefix is identical when this row has never run.
        if (
          blocks &&
          j === 0 &&
          cursor > 0 &&
          !end &&
          !frames.slice(0, cursor).some((snapshot) => snapshot.next === i + 1)
        ) {
          setRunning(false)
          setChecked(false)
          onDraft({ rows: next, input })
        } else change(next)
      }
      if (i === selected && editing === j) {
        const common = {
          autoFocus: true,
          'aria-label': name,
          onBlur: () => edit(null),
          onKeyDown: (e: React.KeyboardEvent) => {
            if (e.key === 'Escape' || (e.key === 'Enter' && !choices)) {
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
          {blocks && (
            <span className="fragment-mark" aria-hidden="true">
              {choices ? '▾' : '✎'}
            </span>
          )}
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
  const rowTools = (
    <div className="row-tools">
      {rows.length > 0 ? (
        <>
          {!blocks && (
            <small>
              {t('line')} {selected + 1}
            </small>
          )}
          {!blocks && (
            <button onClick={() => insert(selected + 1)}>
              {t('after')} {selected + 1}
            </button>
          )}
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
  )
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
            <div className="program-workspace">
              {blocks && (
                <aside className="block-palette">
                  <button
                    className="palette-toggle"
                    aria-expanded={paletteOpen}
                    aria-controls="assembly-palette"
                    onClick={() => setPaletteOpen(!paletteOpen)}
                  >
                    ＋ {t('add')}
                  </button>
                  <div
                    id="assembly-palette"
                    className="palette-options"
                    data-open={paletteOpen}
                  >
                    <h3>{t('palette')}</h3>
                    {operations.map((op) => (
                      <button
                        key={op}
                        draggable
                        onDragStart={(e) => beginDrag(e, { op })}
                        onDragEnd={finishDrag}
                        onClick={() =>
                          insert(
                            selected < 0 ? rows.length : selected + 1,
                            samples[op],
                          )
                        }
                      >
                        <span aria-hidden="true">＋</span> {op}
                      </button>
                    ))}
                  </div>
                </aside>
              )}
              <div className="program-stack" data-dragging={dragging}>
                {rows.map((row, i) => (
                  <Fragment key={lineKeys[i]}>
                    {blocks && gap(i)}
                    <div
                      className="program-line"
                      data-line={i}
                      data-selected={i === selected}
                      data-executed={executed === i + 1}
                      aria-current={frame.next === i + 1 ? 'step' : undefined}
                      onClick={(e) => {
                        if (
                          blocks &&
                          e.target instanceof Element &&
                          !e.target.closest('button,input,select')
                        ) {
                          select(i)
                          edit(null)
                        }
                      }}
                      draggable={!blocks}
                      onDragStart={
                        blocks ? undefined : (e) => beginDrag(e, { from: i })
                      }
                      onDragEnd={finishDrag}
                      onDragOver={(e) => {
                        if (drag.current) {
                          e.preventDefault()
                          if (blocks) setDropAt(blockPosition(e, i))
                        }
                      }}
                      onDrop={(e) => {
                        if (blocks) drop(e, blockPosition(e, i))
                        else if (drag.current && 'from' in drag.current) {
                          e.preventDefault()
                          move(drag.current.from, i)
                          finishDrag()
                        }
                      }}
                      onKeyDown={(e) => {
                        if (
                          e.altKey &&
                          (!blocks ||
                            (e.target instanceof Element &&
                              e.target.closest('.line-number'))) &&
                          ['ArrowDown', 'ArrowUp'].includes(e.key)
                        ) {
                          e.preventDefault()
                          move(i, i + (e.key === 'ArrowDown' ? 1 : -1))
                        }
                      }}
                    >
                      {blocks && (
                        <span
                          className="block-handle"
                          draggable
                          onDragStart={(e) => beginDrag(e, { from: i })}
                          onDragEnd={finishDrag}
                          title={t('moveBlock')}
                          aria-hidden="true"
                        >
                          ⠿
                        </span>
                      )}
                      <button
                        className="line-number"
                        aria-label={t('line') + ' ' + (i + 1)}
                        aria-pressed={i === selected}
                        onClick={() => {
                          select(blocks && selected === i ? -1 : i)
                          edit(null)
                        }}
                      >
                        {i + 1}
                      </button>
                      {blocks && frame.next === i + 1 && (
                        <small className="block-next">▶ {t('nextLine')}</small>
                      )}
                      {blocks && i === selected && (
                        <small className="block-selection">
                          ✓ {t('selectedBlock')}
                        </small>
                      )}
                      <span className="sentence">{sentence(row, i)}</span>
                      {executed === i + 1 && (
                        <small className="line-effect">{effect}</small>
                      )}
                      {!blocks && frame.next === i + 1 && (
                        <small className="next-line">{t('nextLine')}</small>
                      )}
                      {blocks && i === selected && rowTools}
                    </div>
                  </Fragment>
                ))}
                {blocks && gap(rows.length)}
                {!blocks && rowTools}
              </div>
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
                      setLineKeys(programs.F1.map(() => nextKey.current++))
                      onDraft({ rows: programs.F1, input: '4' })
                      select(0)
                    }
                  }
                }}
              />
            ))}
          </div>
          {blocks && executed && (
            <small className="box-step">
              {t('executedBlock')} {executed} · {rows[executed - 1]![0]}
            </small>
          )}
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
