import { LayerFigure } from './LayerFigure'
import { useState } from 'react'
import type { Locale } from '../../src/locales'
import { Learning } from '../../src/components/patterns/Learning'
import { TextField } from '../../src/components/base/TextField'
import { Button } from '../../src/components/base/Button'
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
  function next() {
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
      <div data-learning-mission="">
        <section data-learning-panel="" className="collect-board">
          <LayerFigure locale={locale} collected={rounds} />
          <p data-current-count="" aria-live="polite">
            {t('boxB')} · {4 * rounds}
          </p>
        </section>
        <Learning
          embedded
          question={t('predict')}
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
                    label={t(movedAgain ? 'countNow' : 'predict')}
                    value={value}
                    onChange={(v) => {
                      setValue(v)
                      setResult(null)
                    }}
                  />
                ) : (
                  <label>
                    {t('gap')}{' '}
                    <select
                      value={value}
                      onChange={(e) => {
                        setValue(e.target.value)
                        setResult(null)
                      }}
                    >
                      <option value="">{t('choose')}</option>
                      {[
                        'Wypisz pudełko A',
                        'Zwiększ B o A',
                        'Zwiększ A o B',
                      ].map((v) => (
                        <option key={v} value={v}>
                          {locale === 'pl'
                            ? v
                            : (
                                {
                                  'Wypisz pudełko A': 'Print box A',
                                  'Zwiększ B o A': 'Increase B by A',
                                  'Zwiększ A o B': 'Increase A by B',
                                } as Record<string, string>
                              )[v]}
                        </option>
                      ))}
                    </select>
                  </label>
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
                      <button onClick={() => setHints(hints + 1)}>
                        {t('hint')}
                      </button>
                    )}
                    {hints > 0 && <p>{t('hint1')}</p>}
                    {hints > 1 && <p>{t('hint2')}</p>}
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
