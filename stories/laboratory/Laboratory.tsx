import { Fragment, useEffect, useId, useRef, useState } from 'react'
import { Pause, Play, RotateCcw, Square, StepForward } from 'lucide-react'
import type { Locale } from '../../src/locales'
import { letters, formatStep } from '../../src/components/product/step'
import { Confirmation } from '../../src/components/base/Confirmation'
import { InstructionRow } from '../../src/components/product/InstructionRow'
import { MemoryBox } from '../../src/components/product/MemoryBox'
import { ProgramOutput } from '../../src/components/product/ProgramOutput'
import { TrayFigure } from '../../src/design-system/learner/TrayFigure'
import { labText } from './copy'
import { Editor, Palette } from './Editor'
import { DraftStatus, Results } from './Results'
import {
  initialRows,
  matches,
  recordedCases,
  recordedTrace,
  row,
  rowProblem,
  sentence,
  zero,
  type Case,
  type Op,
  type Preset,
  type Row,
  type SaveState,
  type View,
} from './fixtures'
import './laboratory.css'

export type LaboratoryProps = {
  locale: Locale
  initialView: View
  preset: Preset
  saveState: SaveState
}
export function Laboratory({
  locale,
  initialView,
  preset,
  saveState,
}: LaboratoryProps) {
  const t = labText[locale]
  const [rows, setRows] = useState(() => initialRows(preset))
  const playground = [
    'scratch',
    'empty',
    'error',
    'limit',
    'longValue',
  ].includes(preset)
  const [view, setView] = useState(
    initialView === 'check' && playground ? 'build' : initialView,
  )
  const [selected, setSelected] = useState<string | undefined>(
    rows[Math.min(2, rows.length - 1)]?.id,
  )
  const [manual, setManual] = useState(
    preset === 'beforeRepair' || preset === 'historical'
      ? '9'
      : preset === 'branchTrue'
        ? '2'
        : '4',
  )
  const [testInput, setTestInput] = useState<string | null>(
    preset === 'historical' ? '2' : null,
  )
  const [step, setStep] = useState(
    initialView === 'execution' || preset === 'historical'
      ? preset === 'repaired'
        ? 3
        : preset === 'branchTrue' || preset === 'branchFalse'
          ? 2
          : preset === 'historical' || preset === 'stopped'
            ? 2
            : preset === 'limit' || preset === 'error' || preset === 'longValue'
              ? 1
              : 0
      : 0,
  )
  const [signal, setSignal] = useState<
    'ready' | 'stopped' | 'historical' | 'limit' | 'error'
  >(
    preset === 'historical'
      ? 'historical'
      : preset === 'stopped'
        ? 'stopped'
        : preset === 'limit'
          ? 'limit'
          : preset === 'error'
            ? 'error'
            : 'ready',
  )
  const [playback, setPlayback] = useState<'paused' | 'playing' | 'running'>(
    'paused',
  )
  const [speed, setSpeed] = useState('medium')
  const [save, setSave] = useState(saveState)
  const [cases, setCases] = useState<Case[] | null>(() =>
    initialView === 'check' || preset === 'historical'
      ? recordedCases(rows, preset === 'historical')
      : null,
  )
  const [stale, setStale] = useState(false)
  const inputErrorId = useId()
  const [edited, setEdited] = useState(false)
  const [taskOpen, setTaskOpen] = useState(
    () => !window.matchMedia('(max-width: 47rem)').matches,
  )
  const host = useRef<HTMLDivElement>(null)
  const nextId = useRef(0)
  const input = testInput ?? manual
  const trace = recordedTrace(rows, input)
  const snapshot = trace?.[step] ?? zero
  const previous = step > 0 ? trace?.[step - 1] : undefined
  const executed = previous?.next
  const names = rows.map((r) => sentence(r, rows))
  const effect =
    previous && executed && names[executed - 1]
      ? formatStep(
          {
            previous,
            current: snapshot,
            executed: { line: executed, name: names[executed - 1]! },
            program: names,
          },
          locale,
        )
      : null
  const nextName = snapshot.next === null ? undefined : names[snapshot.next - 1]
  const last = trace ? trace.length - 1 : 0
  const exhausted = matches(rows, 'error') && trace?.at(-1)?.next === 2
  const loop = matches(rows, 'limit')
  const scratch = playground
  const isText = preset === 'whitespace'
  const isBranch = preset === 'branchTrue' || preset === 'branchFalse'
  const title = scratch
    ? t.playground
    : isText
      ? t.spaceTask
      : isBranch
        ? t.branchTask
        : t.taskTitle
  const valid =
    rows.length > 0 && rows.every((r) => !rowProblem(r, rows, locale))
  const checkable = !scratch && recordedCases(rows) !== null
  const validInput =
    isText || manual.trim() === '' || /^-?\d+(?:\s+-?\d+)*$/.test(manual.trim())
  const sampleInputs =
    preset === 'error' ? t.twoInputs : isBranch ? t.branchInputs : t.sampleInput
  const canStep = !!trace && valid && step < last && signal === 'ready'
  // Each tick displays one hand-authored committed snapshot. No worker starts.
  useEffect(() => {
    if (playback === 'paused' || last === 0) return
    const delay =
      playback === 'running'
        ? 200
        : speed === 'slow'
          ? 1800
          : speed === 'fast'
            ? 450
            : 900
    const timer = window.setTimeout(() => {
      const index = playback === 'running' ? last : Math.min(step + 1, last)
      setStep(index)
      if (index === last) {
        setPlayback('paused')
        if (exhausted) setSignal('error')
        else if (loop) setSignal('limit')
      }
    }, delay)
    return () => window.clearTimeout(timer)
  }, [playback, speed, step, last, exhausted, loop])
  function focus(selector: string) {
    requestAnimationFrame(() =>
      host.current?.querySelector<HTMLElement>(selector)?.focus(),
    )
  }
  function focusRow(id: string | undefined) {
    focus(
      id
        ? '[data-row-selector="' + id + '"]'
        : '[data-labor-anatomy="palette"] button',
    )
  }
  function go(dest: View) {
    setPlayback('paused')
    setView(dest)
    if (dest === 'build') focusRow(selected)
    else focus('[data-view-heading]')
  }
  function rewind() {
    setPlayback('paused')
    setStep(0)
    setSignal('ready')
  }
  function change(next: Row[], id: string | undefined, restoreFocus = false) {
    setRows(next)
    setEdited(true)
    setSelected(id)
    rewind()
    setSave('memory')
    if (cases) setStale(true)
    if (restoreFocus) focusRow(id)
  }
  function restore() {
    const next = initialRows(
      preset === 'empty'
        ? 'scratch'
        : preset === 'incomplete' || preset === 'invalid'
          ? 'repaired'
          : preset,
    )
    change(next, next[0]?.id, view === 'build')
  }
  function add(op: Op) {
    const index = selected
      ? rows.findIndex((r) => r.id === selected) + 1
      : rows.length
    const newRow = row(op, 'new' + ++nextId.current)
    change(
      [...rows.slice(0, index), newRow, ...rows.slice(index)],
      newRow.id,
      true,
    )
  }
  function advance() {
    if (!canStep) return
    setPlayback('paused')
    setView('execution')
    setStep(step + 1)
    if (step + 1 === last) {
      if (exhausted) setSignal('error')
      else if (loop) setSignal('limit')
    }
    if (view === 'build') focus('[data-view-heading]')
  }
  function check() {
    setPlayback('paused')
    setCases(recordedCases(rows))
    setStale(false)
    setView('check')
    focus('[data-view-heading]')
  }
  function replay(value: string) {
    setTestInput(value)
    rewind()
    setView('execution')
    focus('[data-view-heading]')
  }
  function draftStatus() {
    return (
      <DraftStatus
        locale={locale}
        state={save}
        onState={setSave}
        onVersion={(remote) => {
          if (remote) {
            const next = initialRows('beforeRepair')
            change(next, next[0]?.id)
          }
          setSave('syncing')
        }}
      />
    )
  }
  function inputControls() {
    return (
      <div data-labor-input="">
        {testInput !== null ? (
          <>
            <p>
              {t.caseInput} · <code>{JSON.stringify(testInput)}</code>
            </p>
            <button
              type="button"
              onClick={() => {
                setTestInput(null)
                rewind()
              }}
            >
              {t.backInput} ({manual})
            </button>
          </>
        ) : (
          <label>
            {t.manual}
            <input
              value={manual}
              aria-invalid={!validInput}
              aria-describedby={validInput ? undefined : inputErrorId}
              onChange={(e) => {
                setManual(e.target.value)
                rewind()
              }}
            />
          </label>
        )}
        {testInput === null && !validInput && (
          <p id={inputErrorId} data-field-error="">
            {t.invalidInput}
          </p>
        )}
        {!isText && !loop && preset !== 'longValue' && (
          <small>{sampleInputs}</small>
        )}
      </div>
    )
  }
  function recovery() {
    return !trace && valid ? (
      <div>
        <p>{/^(1|2|4|9)$/.test(input) ? t.noTrace : t.inputUnavailable}</p>
        {!recordedTrace(rows, '4') && (
          <button type="button" onClick={restore}>
            {t.restore}
          </button>
        )}
      </div>
    ) : null
  }
  return (
    <div data-laboratory="" ref={host}>
      <p data-labor-crumb="">{t.lab}</p>
      <h1>{title}</h1>
      {save === 'reauth' ? (
        <section data-labor-anatomy="results">
          <h2>{t.reauth}</h2>
          <p>{t.hidden}</p>
          <button type="button" onClick={() => setSave('memory')}>
            {t.sameProfile}
          </button>
        </section>
      ) : (
        <>
          <nav data-labor-modes="" aria-label={t.lab}>
            {(
              ['build', 'execution', ...(scratch ? [] : ['check'])] as View[]
            ).map((mode) => (
              <button
                type="button"
                key={mode}
                aria-pressed={mode === view}
                onClick={() => go(mode)}
              >
                {mode === 'check' ? t.results : t[mode]}
              </button>
            ))}
          </nav>
          {view === 'build' && (
            <div data-labor-grid="build">
              {!scratch && (
                <details
                  data-labor-anatomy="task"
                  open={taskOpen}
                  onToggle={(e) => setTaskOpen(e.currentTarget.open)}
                >
                  <summary>{t.task}</summary>
                  {!isBranch && !isText && <TrayFigure locale={locale} />}
                  <p>
                    {isText
                      ? t.spacePrompt
                      : isBranch
                        ? t.branchPrompt
                        : t.prompt}
                  </p>
                  <div data-labor-example="">
                    <strong>{t.example}</strong>
                    <dl>
                      <div>
                        <dt>{t.input}</dt>
                        <dd>{isText ? '[]' : isBranch ? '2' : '4'}</dd>
                      </div>
                      <div>
                        <dt>{t.output}</dt>
                        <dd>
                          <pre data-output="">
                            {isText ? 'A  B\n' : isBranch ? '0' : '12'}
                          </pre>
                        </dd>
                      </div>
                    </dl>
                  </div>
                </details>
              )}
              <section data-labor-anatomy="editor">
                <header>
                  <h2>{t.program}</h2>
                  {draftStatus()}
                </header>
                <div data-labor-actions="">
                  <button
                    type="button"
                    data-main-action=""
                    disabled={!canStep}
                    onClick={advance}
                  >
                    <StepForward aria-hidden="true" />
                    {t.step}
                  </button>
                  {!scratch && (
                    <button type="button" disabled={!checkable} onClick={check}>
                      {t.check}
                    </button>
                  )}
                  {scratch && (
                    <Confirmation
                      title={t.confirm}
                      description={t.clearDescription}
                      action={t.clear}
                      cancel={t.cancel}
                      onConfirm={() => change([], undefined, true)}
                    />
                  )}
                </div>
                {rows.length ? (
                  <Editor
                    rows={rows}
                    locale={locale}
                    selected={selected}
                    onSelect={setSelected}
                    onChange={change}
                  />
                ) : (
                  <p>{t.empty}</p>
                )}
                <div role="status">{edited ? t.edited : ''}</div>
                {recovery()}
                {inputControls()}
              </section>
              <Palette locale={locale} onAdd={add} />
            </div>
          )}
          {view === 'execution' && (
            <div data-labor-grid="execution">
              <section data-labor-anatomy="observation">
                <h2 data-view-heading="" tabIndex={-1}>
                  {t.effect}
                </h2>
                {signal !== 'ready' && (
                  <p data-caution="" role="status">
                    {t[signal]}
                  </p>
                )}
                <div data-step-effect="" aria-live="polite">
                  {effect ? (
                    <>
                      <small>
                        {t.executed} · {t.line} {executed}
                      </small>
                      <h3 lang="pl">{names[executed! - 1]}</h3>
                      <strong>
                        {effect.effects.map((message, i) => (
                          <Fragment key={message}>
                            {i > 0 && ' · '}
                            {snapshot.branch !== null &&
                            nextName &&
                            message.endsWith(nextName) ? (
                              <>
                                {message.slice(0, -nextName.length)}
                                <span lang="pl">{nextName}</span>
                              </>
                            ) : (
                              message
                            )}
                          </Fragment>
                        ))}
                      </strong>
                    </>
                  ) : (
                    <p>{t.initial}</p>
                  )}
                </div>
                <div data-labor-next="">
                  <small>{t.next}</small>
                  <p>
                    {snapshot.next === null ? (
                      t.complete
                    ) : nextName ? (
                      <>
                        {t.line} {snapshot.next} ·{' '}
                        <span lang="pl">{nextName}</span>
                      </>
                    ) : (
                      t.empty
                    )}
                  </p>
                </div>
                <div data-labor-actions="">
                  {signal === 'historical' ? (
                    <button data-main-action="" type="button" onClick={rewind}>
                      {t.restart}
                    </button>
                  ) : (
                    <>
                      <button
                        data-main-action=""
                        type="button"
                        onClick={advance}
                        disabled={!canStep || playback !== 'paused'}
                      >
                        <StepForward aria-hidden="true" />
                        {t.step}
                      </button>
                      <button
                        type="button"
                        disabled={
                          (!canStep && playback !== 'playing') ||
                          playback === 'running'
                        }
                        onClick={() =>
                          setPlayback(
                            playback === 'playing' ? 'paused' : 'playing',
                          )
                        }
                      >
                        {playback === 'playing' ? (
                          <Pause aria-hidden="true" />
                        ) : (
                          <Play aria-hidden="true" />
                        )}
                        {playback === 'playing' ? t.pause : t.play}
                      </button>
                      <label>
                        {t.pace}
                        <select
                          value={speed}
                          onChange={(e) => setSpeed(e.target.value)}
                        >
                          {(['slow', 'medium', 'fast'] as const).map((s) => (
                            <option key={s} value={s}>
                              {t[s]}
                            </option>
                          ))}
                        </select>
                      </label>
                      <button
                        type="button"
                        disabled={!canStep || playback !== 'paused'}
                        onClick={() => setPlayback('running')}
                      >
                        {t.run}
                      </button>
                      <button
                        type="button"
                        disabled={playback === 'paused'}
                        onClick={() => {
                          setPlayback('paused')
                          setSignal('stopped')
                        }}
                      >
                        <Square aria-hidden="true" />
                        {t.stop}
                      </button>
                      <button type="button" onClick={rewind}>
                        <RotateCcw aria-hidden="true" />
                        {t.reset}
                      </button>
                    </>
                  )}
                  <button type="button" onClick={() => go('build')}>
                    {t.edit}
                  </button>
                </div>
                {recovery()}
              </section>
              <section data-labor-anatomy="memory">
                <h2>{t.boxes}</h2>
                <dl data-memory-grid="">
                  {letters.map((letter) => (
                    <MemoryBox
                      key={letter}
                      locale={locale}
                      letter={letter}
                      value={snapshot.boxes[letter]}
                      previous={previous?.boxes[letter]}
                    />
                  ))}
                </dl>
                <div data-labor-io="">
                  <p>
                    {t.input} · <code>{JSON.stringify(input)}</code>
                    <br />
                    {t.consumedCount}: <code>{snapshot.consumed}</code>
                  </p>
                  <ProgramOutput locale={locale} value={snapshot.output} />
                </div>
                {inputControls()}
              </section>
              <section data-labor-anatomy="trace">
                <h2>{t.trace}</h2>
                <ol>
                  {names.map((name, i) => (
                    <InstructionRow
                      key={rows[i]!.id}
                      line={i + 1}
                      locale={locale}
                      executed={executed === i + 1}
                      next={snapshot.next === i + 1}
                    >
                      <span lang="pl">{name}</span>
                    </InstructionRow>
                  ))}
                </ol>
              </section>
            </div>
          )}
          {view === 'check' && (
            <div data-view-heading="" tabIndex={-1}>
              <Results
                locale={locale}
                cases={cases}
                stale={stale}
                available={checkable}
                onCheck={check}
                onReplay={replay}
                onEdit={() => go('build')}
                onRestore={restore}
              />
            </div>
          )}
        </>
      )}
      <footer>{t.demo}</footer>
    </div>
  )
}
