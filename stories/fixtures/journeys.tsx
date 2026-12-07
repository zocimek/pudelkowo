import { useContext, useState, useRef, useLayoutEffect } from 'react'
import { StoryPreferences } from '../../.storybook/preferences'
import { StepForward } from 'lucide-react'
import type { Locale } from '../../src/locales'
import { labCopy } from '../../src/locales/lab'
import { Header } from '../../src/components/Header'
import { Button } from '../../src/components/base/Button'
import { Disclosure } from '../../src/components/base/Disclosure'
import { TextField } from '../../src/components/base/TextField'
import {
  Learning,
  NumericAnswerForm,
} from '../../src/components/patterns/Learning'
import { Lab } from '../../src/components/patterns/Lab'
import {
  Feedback,
  type FeedbackProps,
} from '../../src/components/product/Feedback'
import { InstructionRow } from '../../src/components/product/InstructionRow'
import { MemoryBox } from '../../src/components/product/MemoryBox'
import { StepSummary } from '../../src/components/product/StepSummary'
import { ProgramOutput } from '../../src/components/product/ProgramOutput'
import { letters, formatStep } from '../../src/components/product/step'
import { program, patternSteps, start, RowFields } from './lab'

export function LearningExample({
  language,
  scenario,
  failed,
}: {
  language: Locale
  scenario: boolean
  failed: boolean
}) {
  const locale = language
  const prefs = useContext(StoryPreferences)!
  const [value, setValue] = useState(failed ? '0' : '')
  const [state, setState] = useState<FeedbackProps['state']>(
    failed ? 'error' : 'empty',
  )
  const field = useRef<HTMLDivElement>(null)
  const c = labCopy[locale]
  const error = state === 'error' ? c.wrong : undefined
  function retry() {
    setValue('')
    setState('empty')
    field.current?.querySelector('input')?.focus()
  }
  return (
    <div lang={locale}>
      <Header
        page="exercise"
        locale={locale}
        onLanguageChange={prefs.changeLocale}
      />
      <p>{c.runningExample}</p>
      <Learning
        question={c.question}
        context={<p>{c.demo}</p>}
        attempt={
          <div ref={field}>
            <NumericAnswerForm
              label={c.attempt}
              value={value}
              error={error}
              onChange={(next) => {
                setValue(next)
                setState('empty')
              }}
              checkLabel={c.check}
              onCheck={() =>
                setState(value.trim() === '3' ? 'success' : 'error')
              }
            />
          </div>
        }
        result={
          <Feedback
            locale={locale}
            state={state}
            message={
              state === 'empty'
                ? c.empty
                : state === 'success'
                  ? c.correct
                  : c.retry
            }
            recovery={
              state === 'error' ? (
                <Button label={c.retry} onClick={retry} />
              ) : undefined
            }
          />
        }
        hint={
          scenario ? (
            <Disclosure label={c.hint}>{c.clue}</Disclosure>
          ) : undefined
        }
      />
    </div>
  )
}

export function LabExample({
  language,
  initial,
  inputValue,
}: {
  language: Locale
  initial: number
  inputValue: string
}) {
  const locale = language
  const prefs = useContext(StoryPreferences)!
  const [count, setCount] = useState(initial)
  const [input, setInput] = useState(inputValue)
  const [invalid, setInvalid] = useState(false)
  const [removed, setRemoved] = useState<number[]>([])
  const [dirty, setDirty] = useState(false)
  const [revision, setRevision] = useState(0)
  const editor = useRef<HTMLElement>(null)
  const focusAfterEdit = useRef<'restore' | 'first-row' | null>(null)
  useLayoutEffect(() => {
    const target = focusAfterEdit.current
    if (!target) return
    const selector =
      target === 'restore' ? ':scope > button' : 'fieldset [role="combobox"]'
    editor.current?.querySelector<HTMLElement>(selector)?.focus()
    focusAfterEdit.current = null
  }, [removed, revision])
  const c = labCopy[locale]
  const steps = patternSteps(locale)
  const observation = count === 0 ? null : steps[count - 1]!
  const current = observation?.current ?? start
  function step() {
    if (input.trim() !== '3') {
      setInvalid(true)
      return
    }
    setInvalid(false)
    setCount(count + 1)
  }
  function restore() {
    focusAfterEdit.current = 'first-row'
    setDirty(false)
    setCount(0)
    setRemoved([])
    setRevision(revision + 1)
  }
  return (
    <div lang={locale}>
      <Header
        page="playground"
        locale={locale}
        onLanguageChange={prefs.changeLocale}
      />
      <p>{c.runningExample}</p>
      <Lab
        prompt={c.ready}
        action={
          <button
            type="button"
            data-control="button"
            data-step=""
            disabled={dirty || count === steps.length}
            onClick={step}
          >
            <StepForward aria-hidden="true" />
            {invalid ? c.retry : c.step}
          </button>
        }
        summary={<StepSummary locale={locale} observation={observation} />}
        input={
          <TextField
            label={c.starting}
            value={input}
            error={invalid ? c.invalid : undefined}
            onChange={(next) => {
              setInput(next)
              setCount(0)
              setInvalid(false)
            }}
          />
        }
        memory={
          <section aria-label={c.boxes}>
            <h2>{c.boxes}</h2>
            <dl data-memory-grid="">
              {letters.map((letter) => (
                <MemoryBox
                  key={letter}
                  locale={locale}
                  letter={letter}
                  value={current.boxes[letter]}
                  previous={observation?.previous.boxes[letter]}
                />
              ))}
            </dl>
          </section>
        }
        editor={
          <section ref={editor} aria-label={c.program} data-assembly-editor="">
            <h2>{c.program}</h2>
            {program.map((r, index) =>
              removed.includes(index) ? null : (
                <InstructionRow
                  key={revision + '-' + index}
                  locale={locale}
                  line={index + 1}
                  next={current.next === index + 1}
                  executed={observation?.executed.line === index + 1}
                  onRemove={() => {
                    focusAfterEdit.current = 'restore'
                    setDirty(true)
                    setCount(0)
                    setRemoved([...removed, index])
                  }}
                >
                  <RowFields
                    locale={locale}
                    initial={r}
                    line={index + 1}
                    onEdit={() => {
                      setDirty(true)
                      setCount(0)
                    }}
                  />
                </InstructionRow>
              ),
            )}
            {dirty && <Button label={c.restore} onClick={restore} />}
          </section>
        }
        output={<ProgramOutput locale={locale} value={current.output} />}
        trace={
          <Disclosure label={c.trace}>
            {count === 0 ? (
              c.noStep
            ) : (
              <ol>
                {steps.slice(0, count).map((item, i) => (
                  <li key={i}>
                    {formatStep(item, locale).instruction} ·{' '}
                    {formatStep(item, locale).effects.join(' · ')}
                  </li>
                ))}
              </ol>
            )}
          </Disclosure>
        }
      />
    </div>
  )
}
