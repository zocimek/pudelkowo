import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import * as Tabs from '@radix-ui/react-tabs'
import {
  ArrowLeft,
  FastForward,
  Pause,
  Play,
  RotateCcw,
  Square,
  StepForward,
} from 'lucide-react'
import type { Locale } from '../../src/locales'
import { letters, formatStep } from '../../src/components/product/step'
import { Button } from '../../src/components/base/Button'
import { TextField } from '../../src/components/base/TextField'
import { Select } from '../../src/components/base/Select'
import { ExecutionControls } from '../../src/components/product/ExecutionControls'
import { Confirmation } from '../../src/components/base/Confirmation'
import { ProgramDrag } from '../../src/components/product/ProgramDrag'
import { reorderAtGap } from '../../src/components/product/programOrder'
import { InstructionRow } from '../../src/components/product/InstructionRow'
import { MemoryBox } from '../../src/components/product/MemoryBox'
import { ProgramOutput } from '../../src/components/product/ProgramOutput'
import { TaskInstructions } from '../../src/components/product/TaskInstructions'
import type { ReactNode } from 'react'
import {
  isBelowMd,
  prefersReducedMotion,
  stepRevealDelta,
} from './narrowScreen'
import type { Snapshot } from '../../src/components/product/step'
import type { SaveState } from './fixtures'
import { labText } from './copy'
import { Editor, Palette } from './Editor'
import { DraftStatus, Results } from './Results'
import {
  row,
  rowProblem,
  sentence,
  type Case,
  type Op,
  type Row,
  type View,
} from './rowModel'
import './laboratory.css'

type Signal = 'ready' | 'stopped' | 'historical' | 'limit' | 'error'
export type WorkspaceProps = {
  locale: Locale
  initialView: View
  initialRows: Row[]
  manualInput: string
  initialStep?: number
  initialSignal?: Signal
  initialCaseInput?: string
  initialCases?: Case[] | null
  initialTaskOpen?: boolean
  saveState: SaveState
  task: { summary?: string; illustration?: ReactNode; body: ReactNode } | null
  title: string
  footer: ReactNode
  observe: (
    rows: Row[],
    input: string,
  ) => {
    frames: Snapshot[] | null
    error: boolean
    limit: boolean
    reason?: string
  }
  verdict: (rows: Row[]) => Case[] | null
  examples: (rows: Row[]) => string[]
  restoreRows: () => Row[]
  previousVersion?: () => Row[]
  onDraft?: (rows: Row[], input: string, change: 'program' | 'input') => void
  onStart?: () => void
  onChecked?: (cases: Case[]) => void
  active?: boolean
  live?: boolean
}
export function Workspace({
  locale,
  initialView,
  initialRows,
  manualInput,
  initialStep = 0,
  initialSignal = 'ready',
  initialCases = null,
  initialCaseInput,
  saveState,
  task,
  title,
  footer,
  observe,
  verdict,
  examples,
  restoreRows,
  previousVersion,
  initialTaskOpen = true,
  onDraft,
  onStart,
  onChecked,
  active = true,
  live = false,
}: WorkspaceProps) {
  const t = labText[locale]
  const [paletteLayout, setPaletteLayout] = useState<{
    compact: boolean
    focusedInstruction: string | null
  }>({ compact: false, focusedInstruction: null })
  const compactPalette = paletteLayout.compact
  const [rows, setRows] = useState(initialRows)
  const scratch = task === null
  const [view, setView] = useState(
    initialView === 'check' && scratch ? 'build' : initialView,
  )
  const [selected, setSelected] = useState<string | undefined>(
    rows[Math.min(2, rows.length - 1)]?.id,
  )
  const [manual, setManual] = useState(manualInput)
  const [testInput, setTestInput] = useState<string | null>(
    initialCaseInput ?? null,
  )
  const [step, setStep] = useState(initialStep)
  const [signal, setSignal] = useState<Signal>(initialSignal)
  const [playback, setPlayback] = useState<'paused' | 'playing' | 'running'>(
    'paused',
  )
  const [speed, setSpeed] = useState('medium')
  const [save, setSave] = useState(saveState)
  const [cases, setCases] = useState(initialCases)
  const [stale, setStale] = useState(false)
  const [edited, setEdited] = useState(false)
  const host = useRef<HTMLDivElement>(null)
  const taskToggled = useRef(false)
  const [reveal, setReveal] = useState(0)
  useLayoutEffect(() => {
    if (view === 'build' || taskToggled.current || !isBelowMd()) return
    const details = host.current?.querySelector<HTMLDetailsElement>(
      '[data-task-instructions] details',
    )
    if (details) details.open = false
  }, [view])
  useLayoutEffect(() => {
    const workspace = host.current!
    const heading = workspace.querySelector('h1')!
    function measure() {
      const em = parseFloat(getComputedStyle(workspace).fontSize)
      const compact = workspace.clientWidth <= 49 * em
      const active = workspace.ownerDocument.activeElement
      const choice = active?.matches('[data-labor-palette] > summary')
        ? active.parentElement?.querySelector('[data-palette-group] button')
        : active?.closest('[data-palette-group] button')
      const focusedInstruction =
        choice && workspace.contains(choice)
          ? choice.getAttribute('data-instruction')
          : null
      setPaletteLayout((previous) =>
        previous.compact === compact
          ? previous
          : { compact, focusedInstruction },
      )
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(workspace)
    // The title also resizes when text is enlarged without resizing the viewport.
    observer.observe(heading)
    return () => observer.disconnect()
  }, [])
  useLayoutEffect(() => {
    const workspace = host.current!
    if (
      paletteLayout.focusedInstruction === null ||
      workspace.ownerDocument.activeElement !== workspace.ownerDocument.body
    )
      return
    const target = Array.from(
      workspace.querySelectorAll<HTMLButtonElement>(
        '[data-palette-group] button',
      ),
    ).find(
      (button) =>
        button.dataset.instruction === paletteLayout.focusedInstruction,
    )
    if (target) {
      const disclosure = target.closest('details')
      if (disclosure) disclosure.open = true
      target.focus()
    }
  }, [paletteLayout])
  const nextId = useRef(0)
  const focusAfterBuildChange = useRef(false)
  const input = testInput ?? manual
  const observed = useMemo(() => observe(rows, input), [observe, rows, input])
  const trace = observed.frames
  const snapshot = trace?.[step] ?? {
    boxes: { A: 0, B: 0, C: 0, D: 0 },
    consumed: 0,
    next: 1,
    branch: null,
    output: '',
  }
  const previous = step > 0 ? trace?.[step - 1] : undefined
  const inputTotal = input.trim() ? input.trim().split(/\s+/).length : 0
  const executed = previous?.next
  const names = rows.map((r) => sentence(r, rows, locale))
  const effect =
    previous && executed && names[executed - 1]
      ? formatStep(
          {
            previous,
            current: snapshot,
            executed: { line: executed, name: names[executed - 1]! },
            program: names,
            input,
          },
          locale,
        )
      : null
  const nextName = snapshot.next === null ? undefined : names[snapshot.next - 1]
  // formatStep lists box changes first; they keep the box-value face, while the
  // prose effects use the label face so the next line fits on a short phone.
  const changedBoxes = previous
    ? letters.filter((l) => previous.boxes[l] !== snapshot.boxes[l]).length
    : 0
  const effectPart = (messages: string[]) =>
    messages.map((message, i) => (
      <Fragment key={message}>
        {i > 0 && ' · '}
        {snapshot.branch !== null && nextName && message.endsWith(nextName) ? (
          <>
            {message.slice(0, -nextName.length)}
            <span lang={locale}>{nextName}</span>
          </>
        ) : (
          message
        )}
      </Fragment>
    ))
  const last = trace ? trace.length - 1 : 0
  const exhausted = observed.error
  const loop = observed.limit
  const modes: View[] = scratch
    ? ['build', 'execution']
    : ['build', 'execution', 'check']
  const valid =
    rows.length > 0 && rows.every((r) => !rowProblem(r, rows, locale))
  const checkable = !scratch && (live || verdict(rows) !== null)
  const readsInput = rows.some((item) => item.op === 'read')
  const validInput =
    !readsInput ||
    (live
      ? /^[+-]?\d+$/.test(manual.trim()) && Number.isSafeInteger(Number(manual))
      : manual.trim() === '' || /^-?\d+(?:\s+-?\d+)*$/.test(manual.trim()))
  const inputExamples = useMemo(() => examples(rows), [examples, rows])
  const canStep =
    !!trace &&
    (live || valid) &&
    step < last &&
    (signal === 'ready' || (live && signal === 'stopped'))
  // Display only complete instruction snapshots.
  if (!active && playback !== 'paused') setPlayback('paused')
  useEffect(() => {
    if (!active) return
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
  }, [active, playback, speed, step, last, exhausted, loop])
  function focus(selector: string, options?: FocusOptions) {
    requestAnimationFrame(() =>
      host.current?.querySelector<HTMLElement>(selector)?.focus(options),
    )
  }
  useLayoutEffect(() => {
    if (view !== 'build' || !focusAfterBuildChange.current) return
    focusAfterBuildChange.current = false
    const target = selected
      ? host.current?.querySelector<HTMLButtonElement>(
          '[data-row-selector="' + selected + '"]',
        )
      : firstPaletteChoice()
    target?.focus()
  }, [rows, selected, view])
  function firstPaletteChoice() {
    const disclosure = host.current?.querySelector<HTMLDetailsElement>(
      '[data-labor-palette]',
    )
    if (disclosure) disclosure.open = true
    return (
      host.current?.querySelector<HTMLButtonElement>(
        '[data-palette-group] button',
      ) ?? null
    )
  }
  function go(dest: View) {
    setPlayback('paused')
    setView(dest)
    if (dest === 'build') focusAfterBuildChange.current = true
    else focus('[data-view-heading]')
  }
  function rewind() {
    setPlayback('paused')
    setStep(0)
    setSignal('ready')
  }
  function change(next: Row[], id: string | undefined, restoreFocus = false) {
    focusAfterBuildChange.current = restoreFocus
    setRows(next)
    onDraft?.(next, manual, 'program')
    setEdited(true)
    setSelected(id)
    rewind()
    setSave('memory')
    if (cases) setStale(true)
  }
  function restore() {
    const next = restoreRows()
    change(next, next[0]?.id, view === 'build')
  }
  function add(op: Op, index = rows.length) {
    let id: string
    do {
      id = 'new' + ++nextId.current
    } while (rows.some((r) => r.id === id))
    const newRow = row(op, id)
    change(
      [...rows.slice(0, index), newRow, ...rows.slice(index)],
      newRow.id,
      true,
    )
  }
  function resume(mode: 'running' | 'playing' | 'paused') {
    onStart?.()
    setSignal('ready')
    setPlayback(mode)
  }
  function advance() {
    if (!canStep) return
    resume('paused')
    setView('execution')
    setStep(step + 1)
    if (step + 1 === last) {
      if (exhausted) setSignal('error')
      else if (loop) setSignal('limit')
    }
    // Below md the reveal below owns scrolling, so focusing the heading must
    // not scroll the page as well.
    if (view === 'build')
      focus('[data-view-heading]', { preventScroll: isBelowMd() })
    if (isBelowMd()) setReveal((count) => count + 1)
  }
  // Below md the effect and the "Next" line can end under the fold after the
  // view switch; scroll just enough to show the region from the "Step effect"
  // heading through the "Next" line, without motion when reduced. Measure only
  // after React has committed the Step: on a slow device a frame scheduled from
  // the click handler can run first and see the previous, taller layout.
  useEffect(() => {
    if (reveal === 0) return
    // Content that renders after the Step commit can still move the region,
    // later on a slow device. Aim at an absolute scroll position from the
    // region's page coordinates, and re-aim whenever the layout changes during
    // the next second. Each new target replaces a smooth scroll in progress.
    let target: number | undefined
    let frame = 0
    const aim = () => {
      const heading = host.current?.querySelector<HTMLElement>(
        '[data-labor-anatomy=observation] [data-view-heading]',
      )
      const next = host.current?.querySelector<HTMLElement>('[data-labor-next]')
      if (!heading || !next) return
      const from = target ?? window.scrollY
      const shift = from - window.scrollY
      const delta = stepRevealDelta(
        {
          top: heading.getBoundingClientRect().top - shift,
          bottom: next.getBoundingClientRect().bottom - shift,
        },
        document.documentElement.clientHeight,
        {
          start: parseFloat(getComputedStyle(heading).scrollMarginBlockStart),
          end: parseFloat(getComputedStyle(next).scrollMarginBlockEnd),
        },
      )
      if (delta === 0) return
      target = from + delta
      window.scrollTo({
        top: target,
        behavior: prefersReducedMotion() ? 'instant' : 'smooth',
      })
    }
    const schedule = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(aim)
    }
    const observer = new ResizeObserver(schedule)
    if (host.current) observer.observe(host.current)
    observer.observe(document.documentElement)
    const stop = setTimeout(() => observer.disconnect(), 1000)
    schedule()
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(stop)
      observer.disconnect()
    }
  }, [reveal])
  function check() {
    setPlayback('paused')
    const result = verdict(rows)
    setCases(result)
    if (result) onChecked?.(result)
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
          if (remote && previousVersion) {
            const next = previousVersion()
            change(next, next[0]?.id)
          }
          setSave('syncing')
        }}
      />
    )
  }
  function changeManual(value: string) {
    if (value === manual) return
    setManual(value)
    onDraft?.(rows, value, 'input')
    rewind()
  }
  function inputControls() {
    return (
      <div data-labor-input="">
        {testInput === null ? (
          <>
            <TextField
              label={t.manual}
              hint={readsInput ? t.inputFormat : t.noReads}
              sizing="content"
              value={manual}
              error={validInput ? undefined : t.invalidInput}
              onChange={changeManual}
            />
            {inputExamples.length > 0 && (
              <fieldset data-input-examples="">
                <legend>{t.sampleInput}</legend>
                <div>
                  {inputExamples.map((value) => (
                    <Button
                      key={value}
                      label={value}
                      variant="secondary"
                      onClick={() => changeManual(value)}
                    />
                  ))}
                </div>
              </fieldset>
            )}
          </>
        ) : (
          <>
            <p>
              {t.caseInput} ·{' '}
              <code>
                {testInput === '' ? t.emptyInput : JSON.stringify(testInput)}
              </code>
            </p>
            <Button
              variant="outline"
              label={t.backInput}
              onClick={() => {
                setTestInput(null)
                rewind()
                focus('[data-labor-input] input')
              }}
            />
          </>
        )}
      </div>
    )
  }
  function recovery() {
    return !trace && valid && (testInput !== null || validInput) ? (
      <div>
        <p>{inputExamples.length ? t.inputUnavailable : t.noTrace}</p>
        {!inputExamples.length && (
          <Button variant="outline" onClick={restore} label={t.restore} />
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
          <Button
            variant="outline"
            onClick={() => setSave('memory')}
            label={t.sameProfile}
          />
        </section>
      ) : (
        <Tabs.Root
          value={view}
          onValueChange={(value) => {
            setPlayback('paused')
            setView(value as View)
          }}
          data-labor-tabs=""
        >
          <Tabs.List data-labor-modes="" aria-label={t.lab}>
            {modes.map((mode) => (
              <Tabs.Trigger key={mode} value={mode}>
                {mode === 'check' ? t.results : t[mode]}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
          <Tabs.Content
            value={view}
            data-labor-workspace=""
            onClickCapture={(event) => {
              if (
                (event.target as Element).closest(
                  '[data-task-instructions] summary',
                )
              )
                taskToggled.current = true
            }}
          >
            {task && (
              <TaskInstructions
                locale={locale}
                label={t.task}
                summary={task.summary}
                illustration={task.illustration}
                initialOpen={initialTaskOpen}
              >
                {task.body}
              </TaskInstructions>
            )}
            {view === 'build' && (
              <ProgramDrag
                locale={locale}
                onInsert={(op, gap) => add(op as Op, gap)}
                onMove={(id, gap) => {
                  const next = reorderAtGap(rows, id, gap)
                  if (next !== rows) change(next, id, true)
                  return next !== rows
                }}
              >
                <div data-labor-grid="build">
                  {compactPalette && (
                    <details data-labor-palette="">
                      <summary>{t.add}</summary>
                      <Palette locale={locale} onAdd={add} />
                    </details>
                  )}
                  <section data-labor-anatomy="editor">
                    <header>
                      <h2>{t.program}</h2>
                      {draftStatus()}
                    </header>
                    <div data-labor-actions="">
                      <Button
                        label={t.step}
                        icon={<StepForward />}
                        disabled={!canStep}
                        onClick={advance}
                      />
                      {!scratch && (
                        <Button
                          label={t.check}
                          variant="outline"
                          disabled={!checkable}
                          onClick={check}
                        />
                      )}
                      {scratch && (
                        <Confirmation
                          destructive
                          title={t.confirm}
                          description={t.clearDescription}
                          action={t.clear}
                          cancel={t.cancel}
                          onConfirm={() => change([], undefined)}
                          focusAfterConfirm={firstPaletteChoice}
                        />
                      )}
                    </div>
                    <Editor
                      rows={rows}
                      locale={locale}
                      selected={selected}
                      onSelect={setSelected}
                      onChange={change}
                    />
                    <div key={locale} role="status">
                      {edited ? t.edited : ''}
                    </div>
                    {recovery()}
                    {inputControls()}
                  </section>
                  {!compactPalette && <Palette locale={locale} onAdd={add} />}
                </div>
              </ProgramDrag>
            )}
            {view === 'execution' && (
              <div data-labor-grid="execution">
                <section data-labor-anatomy="observation">
                  <h2 data-view-heading="" tabIndex={-1}>
                    {t.effect}
                  </h2>
                  {signal !== 'ready' && (
                    <p key={'signal-' + locale} data-caution="" role="status">
                      {(signal === 'error' || signal === 'limit') &&
                      observed.reason
                        ? observed.reason
                        : t[signal]}
                    </p>
                  )}
                  <div
                    key={'effect-' + locale}
                    data-step-effect=""
                    aria-live="polite"
                  >
                    {effect ? (
                      <>
                        <small>
                          {t.executed} · {t.line} {executed}
                        </small>
                        <h3 lang={locale}>{names[executed! - 1]}</h3>
                        {changedBoxes > 0 && (
                          <strong>
                            {effectPart(effect.effects.slice(0, changedBoxes))}
                          </strong>
                        )}
                        {effect.effects.length > changedBoxes && (
                          <p data-effect-note="">
                            {effectPart(effect.effects.slice(changedBoxes))}
                          </p>
                        )}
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
                          <span lang={locale}>{nextName}</span>
                        </>
                      ) : (
                        t.empty
                      )}
                    </p>
                  </div>
                  {recovery()}
                </section>
                <ExecutionControls
                  label={t.controls}
                  playback={
                    signal === 'historical' ? (
                      <Button label={t.restart} onClick={rewind} />
                    ) : (
                      <>
                        <Button
                          label={t.step}
                          icon={<StepForward />}
                          onClick={advance}
                          disabled={!canStep || playback !== 'paused'}
                        />
                        <Button
                          variant="secondary"
                          label={playback === 'playing' ? t.pause : t.play}
                          icon={playback === 'playing' ? <Pause /> : <Play />}
                          disabled={
                            (!canStep && playback !== 'playing') ||
                            playback === 'running'
                          }
                          onClick={() =>
                            playback === 'playing'
                              ? setPlayback('paused')
                              : resume('playing')
                          }
                        />
                        <Select
                          label={t.pace}
                          value={speed}
                          onChange={setSpeed}
                          options={(['slow', 'medium', 'fast'] as const).map(
                            (value) => ({ value, label: t[value] }),
                          )}
                        />
                      </>
                    )
                  }
                  run={
                    signal !== 'historical' && (
                      <>
                        <Button
                          label={t.run}
                          variant="outline"
                          icon={<FastForward />}
                          disabled={!canStep || playback !== 'paused'}
                          onClick={() => resume('running')}
                        />
                        <Button
                          label={t.stop}
                          variant="ghost"
                          icon={<Square />}
                          disabled={playback === 'paused'}
                          onClick={() => {
                            setPlayback('paused')
                            setSignal('stopped')
                          }}
                        />
                        <Button
                          label={t.reset}
                          variant="ghost"
                          icon={<RotateCcw />}
                          onClick={rewind}
                        />
                      </>
                    )
                  }
                  navigation={
                    <Button
                      label={t.edit}
                      variant="ghost"
                      icon={<ArrowLeft />}
                      onClick={() => go('build')}
                    />
                  }
                />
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
                </section>
                <section data-labor-anatomy="io" data-labor-io="">
                  <div>
                    <h2>{t.input}</h2>
                    <p>
                      {t.consumedCount}:{' '}
                      <code>
                        {snapshot.consumed}
                        {inputTotal > 0 && ' ' + t.ofTotal + ' ' + inputTotal}
                      </code>
                    </p>
                    {inputControls()}
                  </div>
                  <ProgramOutput locale={locale} value={snapshot.output} />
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
                        <span lang={locale}>{name}</span>
                      </InstructionRow>
                    ))}
                  </ol>
                </section>
              </div>
            )}
            {view === 'check' && (
              <Results
                locale={locale}
                cases={cases}
                summary={
                  live && cases
                    ? t.summary +
                      ' · ' +
                      cases.filter((c) => c.result === 'passed').length +
                      '/' +
                      cases.length
                    : undefined
                }
                stale={stale}
                available={checkable}
                onCheck={check}
                onReplay={replay}
                onEdit={() => go('build')}
                onRestore={restore}
              />
            )}
          </Tabs.Content>
          {modes
            .filter((mode) => mode !== view)
            .map((mode) => (
              <Tabs.Content key={mode} value={mode} />
            ))}
        </Tabs.Root>
      )}
      <footer>{footer}</footer>
    </div>
  )
}
