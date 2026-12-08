import {
  Fragment,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { assemblyCopy } from '../../src/locales/assembly'
import { opcodes } from './workspaceProgram'
import type { Locale } from '../../src/locales'
import { MemoryBox } from '../../src/components/product/MemoryBox'
import { ProgramOutput } from '../../src/components/product/ProgramOutput'
import { letters } from '../../src/components/product/step'
import { Disclosure } from '../../src/components/base/Disclosure'
import { CheckResults } from './CheckResults'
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

const studyOperations = operations.filter(
  (op) => op !== 'Wypisz napis' && op !== 'Przejdź do nowej linii',
)

export type Layout = 'orbita' | 'sentence' | 'blocks' | 'listing'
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
  help,
}: {
  locale: Locale
  layout: Layout
  draft: Draft
  onStart: () => void
  onDraft: (d: Draft, change: 'program' | 'input') => void
  onCheck: (passing: number, total: number) => void
  active: boolean
  availability: string
  help: ReactNode
  retry: () => void
}) {
  const t = copy(locale),
    { rows, input } = draft
  const [index, setIndex] = useState(0),
    [running, setRunning] = useState(false),
    [paused, setPaused] = useState(false),
    [inTrace, setInTrace] = useState(false)
  const [results, setResults] = useState<{
    stale: boolean
    cases: ReturnType<typeof caseResults>
  } | null>(null)
  const [caseInput, setCaseInput] = useState<string | null>(null)
  const runInput = caseInput ?? input
  const editorPlace = useRef({ scroll: 0 })
  const switchFocus = useRef(false)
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
    focusLine = useRef<string | null>(null),
    drag = useRef<{ from: number } | { op: Row[0] } | null>(null)
  const { frames, fault } = useMemo(
      () => simulate(rows, Number(runInput)),
      [rows, runInput],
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
  }
  function openTrace() {
    if (inTrace) return
    editorPlace.current.scroll = window.scrollY
    switchFocus.current = true
    edit(null)
    setInTrace(true)
  }
  function returnToEditor() {
    if (!inTrace) return
    setRunning(false)
    if (running) setPaused(true)
    switchFocus.current = true
    setInTrace(false)
  }
  useLayoutEffect(() => {
    if (!switchFocus.current) return
    switchFocus.current = false
    if (inTrace) {
      const panel = root.current?.querySelector<HTMLElement>('.trace-panel')
      panel?.scrollIntoView({ block: 'start' })
      const firstAction = panel?.querySelector<HTMLElement>(
        '.actions button:not(:disabled)',
      )
      firstAction?.focus({ preventScroll: true })
    } else {
      const target =
        root.current?.querySelector<HTMLElement>(
          '[data-line="' + selected + '"] .line-number',
        ) ?? root.current?.querySelector<HTMLElement>('.mode-switch button')
      target?.focus({ preventScroll: true })
      window.scrollTo(0, editorPlace.current.scroll)
    }
  }, [inTrace, selected])
  function writeProgram(rows: readonly Row[], input: string) {
    setResults((previous) => previous && { ...previous, stale: true })
    onDraft({ rows, input }, 'program')
  }
  function change(next: readonly Row[]) {
    rewind()
    writeProgram(next, input)
  }
  function restructure(
    order: number[],
    next: number,
    inserted: Row = addition,
    focusTarget = '.line-number',
  ) {
    setLineKeys(order.map((i) => (i === -1 ? nextKey.current++ : lineKeys[i]!)))
    select(next)
    edit(null)
    focusLine.current = focusTarget
    change(arrange(rows, order, inserted))
  }
  const indices = rows.map((_, i) => i)
  function move(from: number, to: number, focusTarget?: string) {
    if (to < 0 || to >= rows.length || from === to) return
    const order = [...indices]
    order.splice(from, 1)
    order.splice(to, 0, from)
    restructure(order, to, addition, focusTarget)
  }
  function remove(at: number) {
    restructure(
      indices.filter((i) => i !== at),
      Math.max(0, Math.min(at, rows.length - 2)),
    )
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
    const focusTarget = focusLine.current
    if (!focusTarget) return
    focusLine.current = null
    const line = '[data-line="' + selected + '"] '
    // An arrow at the new edge is disabled, so focus falls back to the line number.
    const button = root.current?.querySelector<HTMLElement>(
      [
        line + focusTarget + ':not(:disabled)',
        line + '.line-number',
        '[data-empty-add]',
      ].join(', '),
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
    if (op === 'Przejdź do nowej linii') return t('printedNewline')
    if (op === 'Wypisz napis')
      return (
        t('printed') +
        ' ' +
        JSON.stringify(frame.output.slice(previous.output.length)) +
        '.'
      )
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
      if (inTrace) return display(value) || '…'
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
          writeProgram(next, input)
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
                focusLine.current = '.line-number'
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
                focusLine.current = '.line-number'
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
        {fragment(
          0,
          t('instruction'),
          operations,
          (value) => assemblyCopy[locale].operations[opcodes[value as Row[0]]],
        )}{' '}
        {op === 'Przejdź do nowej linii' ? null : op === 'Wypisz napis' ? (
          fragment(1, t('source'))
        ) : op === 'Skocz do' ? (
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
          <button onClick={() => remove(selected)}>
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
  const controls = (
    <div className="actions">
      {(['step', 'run', 'stop', 'reset'] as const)
        .filter((action) => inTrace || action !== 'stop')
        .map((action) => (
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
              if (action === 'step' || action === 'run') {
                openTrace()
                onStart()
              }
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
                  writeProgram(programs.F1, '4')
                  select(0)
                }
              }
            }}
          />
        ))}
    </div>
  )
  const inputControl = (
    <label className="run-input">
      {t('input')}{' '}
      <select
        value={runInput}
        onChange={(e) => {
          rewind()
          setCaseInput(null)
          onDraft({ rows, input: e.target.value }, 'input')
        }}
      >
        {['0', '2', '4'].map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </label>
  )
  return (
    <div
      ref={root}
      className="workshop"
      data-example={recognize(rows, runInput)}
    >
      <h1>{t('program')}</h1>
      <p>{t('programTask')}</p>
      <p className="task-example">
        <strong>{t('taskExample')}</strong>
      </p>
      <Disclosure label={t('taskDetails')}>
        <p>{t('fullTask')}</p>
        <table className="task-examples">
          <thead>
            <tr>
              <th>{t('readsExample')}</th>
              <th>{t('shouldPrint')}</th>
            </tr>
          </thead>
          <tbody>
            {[
              [0, 0],
              [2, 6],
              [4, 12],
            ].map(([v, total]) => (
              <tr key={v}>
                <td>{v}</td>
                <td>{total}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Disclosure>
      <div className="workshop-meta">
        <small>{t('sim')}</small>
        {help}
      </div>
      {busy ? (
        <>
          <p>{t(availability === 'preparing' ? 'preparing' : 'unavailable')}</p>
          <Button label={t('retry')} onClick={retry} />
        </>
      ) : (
        <>
          <div className="mode-switch">
            <Button
              label={t('buildMode')}
              pressed={!inTrace}
              onClick={returnToEditor}
            />
            <Button
              label={t('traceMode')}
              pressed={inTrace}
              onClick={openTrace}
            />
          </div>
          {inTrace ? (
            <section className={'editor trace-editor ' + layout}>
              <div className="trace-grid">
                <section
                  className="trace-panel"
                  tabIndex={-1}
                  aria-label={t('traceMode')}
                >
                  <h2>{t('traceMode')}</h2>
                  {frame.next !== null && (
                    <p className="trace-next">
                      ▶ {t('nextLine')} · {frame.next}.{' '}
                      {sentence(rows[frame.next - 1]!, frame.next - 1)}
                    </p>
                  )}
                  {executed && (
                    <small className="box-step">
                      {t('executedBlock')} {executed} ·{' '}
                      {
                        assemblyCopy[locale].operations[
                          opcodes[rows[executed - 1]![0]]
                        ]
                      }
                    </small>
                  )}
                  {controls}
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
                  <section className="trace-console">
                    <h3>{t('console')}</h3>
                    {inputControl}
                    <p className="console-read">
                      {frame.consumed
                        ? t('readValue') + ': ' + runInput
                        : t('unread')}
                    </p>
                    {frame.output === '' ? (
                      <p className="empty-output">{t('nothingPrinted')}</p>
                    ) : (
                      <ProgramOutput locale={locale} value={frame.output} />
                    )}
                  </section>
                  <Button label={t('returnEdit')} onClick={returnToEditor} />
                </section>
                <section className="trace-program">
                  <h2>{t('rows')}</h2>
                  {rows.map((row, i) => (
                    <div
                      className="program-line"
                      key={lineKeys[i]}
                      data-line={i}
                      data-executed={executed === i + 1}
                      aria-current={frame.next === i + 1 ? 'step' : undefined}
                    >
                      <span>
                        {i + 1}. {sentence(row, i)}
                      </span>
                      {frame.next === i + 1 && <small>▶ {t('nextLine')}</small>}
                      {executed === i + 1 && (
                        <small className="line-effect">
                          {t('executedBlock')} {i + 1} · {effect}
                        </small>
                      )}
                    </div>
                  ))}
                </section>
              </div>
            </section>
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
                        {studyOperations.map((op) => (
                          <button
                            key={assemblyCopy[locale].operations[opcodes[op]]}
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
                            <span aria-hidden="true">＋</span>{' '}
                            {assemblyCopy[locale].operations[opcodes[op]]}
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
                          aria-current={
                            frame.next === i + 1 ? 'step' : undefined
                          }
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
                            blocks
                              ? undefined
                              : (e) => beginDrag(e, { from: i })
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
                            <>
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
                              <span className="block-moves">
                                {i === selected && (
                                  <>
                                    <button
                                      className="move-up"
                                      aria-label={t('lineUp').replace(
                                        '{n}',
                                        String(i + 1),
                                      )}
                                      disabled={i === 0}
                                      onClick={() => move(i, i - 1, '.move-up')}
                                    >
                                      ↑
                                    </button>
                                    <button
                                      className="move-down"
                                      aria-label={t('lineDown').replace(
                                        '{n}',
                                        String(i + 1),
                                      )}
                                      disabled={i === rows.length - 1}
                                      onClick={() =>
                                        move(i, i + 1, '.move-down')
                                      }
                                    >
                                      ↓
                                    </button>
                                  </>
                                )}
                              </span>
                            </>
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
                          <span className="sentence">{sentence(row, i)}</span>
                          {blocks && (
                            <span className="block-remove">
                              {i === selected && (
                                <button
                                  aria-label={t('remove') + ' ' + (i + 1)}
                                  onClick={() => remove(i)}
                                >
                                  ×
                                </button>
                              )}
                            </span>
                          )}
                          {blocks && frame.next === i + 1 && (
                            <small className="block-next">
                              ▶ {t('nextLine')}
                            </small>
                          )}
                          {executed === i + 1 && (
                            <small className="line-effect">{effect}</small>
                          )}
                          {!blocks && frame.next === i + 1 && (
                            <small className="next-line">{t('nextLine')}</small>
                          )}
                        </div>
                      </Fragment>
                    ))}
                    {blocks && gap(rows.length)}
                    {!blocks && rowTools}
                  </div>
                </div>
              </section>
              {controls}
              {inputControl}
              <Button
                label={t('test')}
                disabled={!rows.length}
                onClick={() => {
                  const cases = caseResults(rows)
                  setResults({ stale: false, cases })
                  onCheck(cases.filter((r) => r.passed).length, cases.length)
                }}
              />
              {results && (
                <CheckResults
                  locale={locale}
                  cases={results.cases}
                  stale={results.stale}
                  trace={(value) => {
                    rewind()
                    setCaseInput(value)
                    openTrace()
                  }}
                />
              )}
            </>
          )}
        </>
      )}
    </div>
  )
}
