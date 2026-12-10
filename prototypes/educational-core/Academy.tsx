import { LayerFigure } from './LayerFigure'
import { useLayoutEffect, useRef } from 'react'
import type { Locale } from '../../src/locales'
import { Learning } from '../../src/components/patterns/Learning'
import { TextField } from '../../src/components/base/TextField'
import { Button } from '../../src/components/base/Button'
import { Select } from '../../src/components/base/Select'
import { Feedback } from '../../src/components/product/Feedback'
import { copy } from './journey-copy'
import { pl, en } from './messages'
import { paths } from './simulation'
import { judgeInteger } from './typedAnswer'
export const initialLesson = {
  stage: 0,
  movedAgain: false,
  hints: 0,
  value: '',
  result: null as boolean | null,
  /** Why a typed answer could not be checked: empty or not a whole number. */
  invalid: null as 'blank' | 'integer' | null,
}
export type Lesson = typeof initialLesson

export function Academy({
  locale,
  go,
  record,
  lesson,
  onChange,
}: {
  locale: Locale
  go: (p: string) => void
  lesson: Lesson
  onChange: (lesson: Lesson) => void
  record: (done: boolean) => void
}) {
  const t = copy(locale)
  const { stage, movedAgain, hints, value, result, invalid } = lesson
  function edit(value: string) {
    onChange({ ...lesson, value, result: null, invalid: null })
  }
  const mission = useRef<HTMLDivElement>(null)
  const nextControl = useRef(false)
  const finalHint = useRef<HTMLParagraphElement>(null)
  const explanation = useRef<HTMLParagraphElement>(null)
  // Set on a rejected check: focus returns to the field so the learner can edit.
  const refocusField = useRef(false)
  useLayoutEffect(() => {
    if (!refocusField.current) return
    refocusField.current = false
    mission.current
      ?.querySelector<HTMLElement>(
        '[data-learning] :is(input, [data-select-trigger])',
      )
      ?.focus()
  })
  useLayoutEffect(() => {
    if (!nextControl.current) return
    nextControl.current = false
    if (stage === 1 && result) {
      explanation.current?.focus()
      return
    }
    mission.current
      ?.querySelector<HTMLElement>('[data-learning] :is(input, button)')
      ?.focus()
  }, [stage, result])
  useLayoutEffect(() => {
    if (hints === 2) finalHint.current?.focus()
  }, [hints])
  function next() {
    nextControl.current = true
    onChange({
      ...lesson,
      stage: stage + 1,
      result: null,
      invalid: null,
      value: '',
    })
    record(false)
  }
  function submit() {
    if (stage === 1) {
      const verdict = judgeInteger(value, 8)
      if (verdict === 'blank' || verdict === 'integer') {
        refocusField.current = true
        onChange({ ...lesson, result: null, invalid: verdict })
        return
      }
      const correct = verdict === 'success'
      nextControl.current = correct
      refocusField.current = !correct
      onChange({
        ...lesson,
        movedAgain: movedAgain || correct,
        result: correct,
        invalid: null,
      })
      return
    }
    const correct = value === 'Zwiększ B o A'
    nextControl.current = correct
    refocusField.current = !correct
    onChange({
      ...lesson,
      result: correct,
      invalid: null,
      stage: correct ? 3 : stage,
    })
    if (correct) record(true)
  }
  const rounds = stage === 3 ? 3 : movedAgain ? 2 : stage === 0 ? 0 : 1
  return (
    <div data-learning-scene="">
      <header>
        <h1>{t('lesson')}</h1>
      </header>
      <div ref={mission} data-learning-mission="">
        <section data-learning-panel="" className="collect-board">
          <LayerFigure locale={locale} collected={rounds} showBox />
          <p data-current-count="" aria-live="polite">
            {t('boxB')} <b>B = {4 * rounds}</b>
          </p>
        </section>
        <Learning
          embedded
          question={t(
            stage === 0
              ? 'firstMove'
              : stage === 2
                ? 'gap'
                : stage === 3
                  ? 'done'
                  : movedAgain
                    ? 'countAfterMove'
                    : 'predict',
          )}
          attempt={
            stage === 0 ? (
              <Button label={t('collect')} onClick={next} />
            ) : stage === 3 ? (
              <Button
                label={t('program')}
                onClick={() => go(paths.memberLab)}
              />
            ) : stage === 1 && result ? (
              <>
                <p ref={explanation} tabIndex={-1}>
                  {t('explain')}
                </p>
                <Button label={t('next')} onClick={next} />
              </>
            ) : (
              <form
                noValidate
                onSubmit={(e) => {
                  e.preventDefault()
                  submit()
                }}
              >
                {stage === 1 ? (
                  <TextField
                    label={t('countNow')}
                    value={value}
                    onChange={edit}
                  />
                ) : (
                  <Select
                    label={t('chooseOp')}
                    value={value}
                    onChange={edit}
                    options={[
                      { value: '', label: t('choose') },
                      { value: 'Wypisz pudełko A', label: t('printA') },
                      { value: 'Zwiększ B o A', label: t('increaseB') },
                      { value: 'Zwiększ A o B', label: t('increaseA') },
                    ]}
                  />
                )}
                <Button label={(locale === 'pl' ? pl : en).check} type="submit" />
                {stage === 1 && (
                  <>
                    {hints < 2 && (
                      <Button
                        variant="outline"
                        label={t('hint')}
                        onClick={() =>
                          onChange({ ...lesson, hints: hints + 1 })
                        }
                      />
                    )}
                    {hints > 0 && <p>{t('hint1')}</p>}
                    {hints > 1 && (
                      <p ref={finalHint} tabIndex={-1}>
                        {t('hint2')}
                      </p>
                    )}
                  </>
                )}
              </form>
            )
          }
          result={
            <Feedback
              message={
                invalid
                  ? (locale === 'pl' ? pl : en)[invalid]
                  : result === null
                    ? ''
                    : stage === 1 && !result
                      ? t('tooFew').replace('{n}', String(4 * rounds))
                      : t(result ? 'good' : 'bad')
              }
              state={
                invalid
                  ? 'error'
                  : result === null
                    ? 'empty'
                    : result
                      ? 'success'
                      : 'error'
              }
            />
          }
        />
      </div>
      <Button
        variant="outline"
        label={t('guide')}
        onClick={() => go(paths.guide)}
      />
    </div>
  )
}
