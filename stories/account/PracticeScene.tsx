import { Confirmation } from '../../src/components/base/Confirmation'
import { useState } from 'react'
import { Button } from '../../src/components/base/Button'
import { Timer } from 'lucide-react'
import {
  Learning,
  NumericAnswerForm,
} from '../../src/components/patterns/Learning'
import { accountCopy } from './copy'
import { Scene } from './Scene'
import type { Locale } from '../../src/locales'

export const practiceStates = [
  'rules',
  'active',
  'result',
  'expired',
  'history',
  'empty',
  'loading',
  'unavailable',
  'pending',
  'confirmed',
  'error',
] as const
export type PracticeState = (typeof practiceStates)[number]
export function PracticeScene({
  locale,
  initial,
}: {
  locale: Locale
  initial: PracticeState
}) {
  const t = accountCopy[locale]
  const [state, setState] = useState(initial)
  const [answer, setAnswer] = useState('')
  const [attempt, setAttempt] = useState<'correct' | 'retry' | undefined>()
  const [outcomes, setOutcomes] = useState([
    initial !== 'rules' && initial !== 'active',
    false,
  ])
  const [task, setTask] = useState(0)
  const activities = [t.work, t.otherWork]
  const questions = [t.trayQuestion, t.robotQuestion]
  const title = (
    {
      rules: 'practice',
      active: 'practice',
      result: 'done',
      expired: 'expired',
      history: 'history',
      empty: 'history',
      loading: 'history',
      unavailable: 'history',
      pending: 'history',
      confirmed: 'history',
      error: 'history',
    } as const
  )[state]
  function openTask(index: number) {
    setTask(index)
    setAnswer('')
    setAttempt(undefined)
  }
  function begin() {
    setOutcomes([false, false])
    openTask(0)
    setState('active')
  }
  return (
    <Scene title={title} locale={locale} note={t.fixture}>
      {state === 'rules' && (
        <>
          <h2>{t.rules}</h2>
          <p>{t.practiceIntro}</p>
          <ol data-account-list="">
            {activities.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ol>
          <Button label={t.begin} onClick={begin} />
        </>
      )}
      {state === 'active' && (
        <>
          <div data-practice-workspace="">
            <aside data-practice-context="">
              <p data-practice-clock="">
                <Timer aria-hidden="true" />
                <span>{t.remaining}</span>
                <time dateTime="PT8M42S">08:42</time>
              </p>
              <h2>{t.activities}</h2>
              <ol data-practice-activities="">
                {activities.map((name, i) => (
                  <li key={name}>
                    <Button
                      variant="ghost"
                      label={name}
                      icon={<span aria-hidden="true">{i + 1}</span>}
                      pressed={task === i}
                      onClick={() => openTask(i)}
                    />
                  </li>
                ))}
              </ol>
            </aside>
            <div data-practice-question="">
              <p data-meta="">{activities[task]}</p>
              <Learning
                embedded
                question={questions[task]!}
                attempt={
                  <NumericAnswerForm
                    label={t.answer}
                    required
                    value={answer}
                    onChange={setAnswer}
                    checkLabel={t.checkAnswer}
                    onCheck={() => {
                      const correct =
                        answer.trim() === (task === 0 ? '12' : '5')
                      setAttempt(correct ? 'correct' : 'retry')
                      setOutcomes(
                        outcomes.map((v, i) => (i === task ? correct : v)),
                      )
                    }}
                  />
                }
                result={
                  attempt && (
                    <p key={locale} role="status" data-prediction={attempt}>
                      {attempt === 'correct' ? t.completed : t.unfinished}
                    </p>
                  )
                }
              />
              <div data-finish-practice="">
                <Confirmation
                  title={t.finishTitle}
                  description={t.finishBody}
                  cancel={t.cancel}
                  action={t.finish}
                  onConfirm={() => setState('result')}
                />
              </div>
            </div>
          </div>
        </>
      )}
      {(state === 'result' || state === 'expired') && (
        <>
          <h2>
            {t.result} · {outcomes.filter(Boolean).length} / 2
          </h2>
          <p>{t.frozen}</p>
          <ol data-account-list="">
            {activities.map((a, i) => (
              <li key={a}>
                <span>{a}</span>
                <strong>{outcomes[i] ? t.completed : t.unfinished}</strong>
              </li>
            ))}
          </ol>
          <Button label={t.viewHistory} onClick={() => setState('history')} />
        </>
      )}
      {state === 'loading' && (
        <>
          <p key={locale} role="status">
            {t.loading}
          </p>
          <Button label={t.showHistory} onClick={() => setState('history')} />
        </>
      )}
      {state === 'unavailable' && (
        <>
          <p role="alert">{t.historyError}</p>
          <Button label={t.retry} onClick={() => setState('loading')} />
        </>
      )}
      {state === 'empty' && (
        <>
          <p>{t.historyEmpty}</p>
          <Button label={t.begin} onClick={() => setState('rules')} />
        </>
      )}
      {['history', 'pending', 'confirmed', 'error'].includes(state) && (
        <>
          <p>{t.privateHistory}</p>
          <h2>{t.frozen}</h2>
          <p>
            {t.result} · {outcomes.filter(Boolean).length} / 2
          </p>
          {state === 'pending' && (
            <p key={locale} role="status">
              {t.validation}
            </p>
          )}
          {state === 'confirmed' && (
            <p key={locale} role="status">
              {t.validationConfirmed}
            </p>
          )}
          {state === 'error' && (
            <>
              <p role="alert">{t.validationError}</p>
              <Button label={t.retry} onClick={() => setState('pending')} />
            </>
          )}
          <Button
            label={t.review}
            variant="secondary"
            onClick={() => setState('result')}
          />
        </>
      )}
    </Scene>
  )
}
