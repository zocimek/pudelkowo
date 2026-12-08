import { LayerFigure } from './LayerFigure'
import { useLayoutEffect, useRef, useState } from 'react'
import type { Locale } from '../../src/locales'
import { Learning } from '../../src/components/patterns/Learning'
import { TextField } from '../../src/components/base/TextField'
import { Button } from '../../src/components/base/Button'
import { Select } from '../../src/components/base/Select'
import { Feedback } from '../../src/components/product/Feedback'
import { copy } from './journey-copy'
import { pl, en } from './messages'
import { paths } from './simulation'
export function Academy({
  locale,
  go,
  record,
}: {
  locale: Locale
  go: (p: string) => void
  record: (done: boolean) => void
}) {
  const t = copy(locale),
    [stage, setStage] = useState(0),
    [movedAgain, setMovedAgain] = useState(false),
    [hints, setHints] = useState(0),
    [value, setValue] = useState(''),
    [result, setResult] = useState<boolean | null>(null)
  const mission = useRef<HTMLDivElement>(null)
  const nextControl = useRef(false)
  const finalHint = useRef<HTMLParagraphElement>(null)
  useLayoutEffect(() => {
    if (!nextControl.current) return
    nextControl.current = false
    mission.current
      ?.querySelector<HTMLElement>('[data-learning] :is(input, button)')
      ?.focus()
  }, [stage, result])
  useLayoutEffect(() => {
    if (hints === 2) finalHint.current?.focus()
  }, [hints])
  function next() {
    nextControl.current = true
    setStage(stage + 1)
    setResult(null)
    setValue('')
    record(false)
  }
  const rounds = stage === 3 ? 3 : movedAgain ? 2 : stage === 0 ? 0 : 1
  return (
    <div data-learning-scene="">
      <header>
        <h1>{t('lesson')}</h1>
      </header>
      <div ref={mission} data-learning-mission="">
        <section data-learning-panel="" className="collect-board">
          <LayerFigure locale={locale} collected={rounds} />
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
                <p>{t('explain')}</p>
                <Button label={t('next')} onClick={next} />
              </>
            ) : (
              <>
                {stage === 1 ? (
                  <TextField
                    label={t('countNow')}
                    value={value}
                    onChange={(v) => {
                      setValue(v)
                      setResult(null)
                    }}
                  />
                ) : (
                  <Select
                    label={t('chooseOp')}
                    value={value}
                    onChange={(v) => {
                      setValue(v)
                      setResult(null)
                    }}
                    options={[
                      { value: '', label: t('choose') },
                      { value: 'Wypisz pudełko A', label: t('printA') },
                      { value: 'Zwiększ B o A', label: t('increaseB') },
                      { value: 'Zwiększ A o B', label: t('increaseA') },
                    ]}
                  />
                )}
                <Button
                  label={
                    stage === 1 && !movedAgain
                      ? t('collectAgain')
                      : (locale === 'pl' ? pl : en).check
                  }
                  onClick={() => {
                    if (stage === 1) setMovedAgain(true)
                    const correct =
                      value === (stage === 1 ? '8' : 'Zwiększ B o A')
                    nextControl.current = correct
                    setResult(correct)
                    if (correct && stage === 2) {
                      record(true)
                      setStage(3)
                    }
                  }}
                />
                {stage === 1 && (
                  <>
                    {hints < 2 && (
                      <Button
                        variant="outline"
                        label={t('hint')}
                        onClick={() => setHints(hints + 1)}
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
              </>
            )
          }
          result={
            <Feedback
              message={result === null ? '' : t(result ? 'good' : 'bad')}
              state={result === null ? 'empty' : result ? 'success' : 'error'}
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
