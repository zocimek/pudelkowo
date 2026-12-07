import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Layers3,
  Lightbulb,
} from 'lucide-react'
import {
  Learning,
  NumericAnswerForm,
} from '../../src/components/patterns/Learning'
import { Button } from '../../src/components/base/Button'
import { Disclosure } from '../../src/components/base/Disclosure'
import { Select } from '../../src/components/base/Select'
import { TextField } from '../../src/components/base/TextField'
import { LearnerHome } from '../../src/design-system/learner/LearnerHome'
import { TrayFigure } from '../../src/design-system/learner/TrayFigure'
import type { Locale } from '../../src/locales'
import { learnerCopy } from '../../src/locales/learner'
import { learningCopy } from './copy'

export type LearningView =
  | 'home'
  | 'returning'
  | 'academy'
  | 'lesson'
  | 'library'
  | 'exercise'
  | 'scenario'
  | 'scenario-member'
  | 'revision'
  | 'unavailable'
type Context = { locale: Locale; href: (id: string) => string }
type Attempt = {
  value: string
  result: 'blank' | 'invalid' | 'wrong' | 'correct' | null
}
const empty: Attempt = { value: '', result: null }
function NumberAttempt({
  locale,
  attempt,
  update,
  expected,
}: {
  locale: Locale
  attempt: Attempt
  update: (a: Attempt) => void
  expected: number
}) {
  const t = learningCopy[locale]
  const error =
    attempt.result && attempt.result !== 'correct'
      ? t[attempt.result]
      : undefined
  return (
    <>
      <NumericAnswerForm
        signed
        label={t.answer}
        value={attempt.value}
        error={error}
        onChange={(value) => update({ value, result: null })}
        checkLabel={t.check}
        onCheck={() => {
          const value = attempt.value.trim()
          update({
            ...attempt,
            result: !value
              ? 'blank'
              : !/^[-+]?\d+$/.test(value)
                ? 'invalid'
                : Number(value) === expected
                  ? 'correct'
                  : 'wrong',
          })
        }}
      />
      {attempt.result === 'correct' && (
        <p key={locale} role="status">
          {t.correct}
        </p>
      )}
    </>
  )
}
const link = (view: LearningView) => 'screens-learning--' + view
function Academy({ locale, href, lesson }: { lesson: boolean } & Context) {
  const t = learningCopy[locale]
  const [prediction, setPrediction] = useState<number | null>(null)
  const collected = prediction === 8 ? 2 : 1
  const [hints, setHints] = useState(0)
  if (!lesson)
    return (
      <div data-learning-scene="">
        <header>
          <p data-meta="">{t.path}</p>
          <h1>{t.pathTitle}</h1>
          <p>{t.pathText}</p>
        </header>
        <section data-learner-hero="">
          <div>
            <h2>{t.lesson}</h2>
            <p>{t.lessonAbout}</p>
            <a data-link-action="primary" href={href(link('lesson'))}>
              {t.continue}
            </a>
          </div>
          <TrayFigure locale={locale} />
        </section>
      </div>
    )
  return (
    <div data-learning-scene="">
      <header>
        <a data-journey-back="" href={href(link('academy'))}>
          <ArrowLeft aria-hidden="true" />
          {t.pathTitle}
        </a>
        <h1>{t.lesson}</h1>
      </header>
      <div data-learning-mission="">
        <section data-learning-panel="" aria-label={learnerCopy[locale].trays}>
          <TrayFigure locale={locale} collected={collected} />
          <p data-current-count="">
            {learnerCopy[locale].countBox} <b>B = {collected * 4}</b>
          </p>
        </section>
        <Learning
          embedded
          question={t.predictTitle}
          context={<p>{t.prompt}</p>}
          attempt={
            <div role="group" aria-label={t.answer} data-learner-actions="">
              {[4, 8, 12].map((value) => (
                <Button
                  key={value}
                  variant="outline"
                  label={String(value)}
                  pressed={prediction === value}
                  onClick={() => setPrediction(value)}
                />
              ))}
            </div>
          }
          result={
            <p
              key={locale}
              role="status"
              data-prediction={prediction === 8 ? 'correct' : 'retry'}
            >
              {prediction === null
                ? ''
                : prediction === 8
                  ? t.confirmPrediction
                  : t.tryPrediction}
            </p>
          }
          hint={
            <>
              <div data-material-hint="">
                <div key={locale} aria-live="polite">
                  {hints > 0 && <p>{t.firstHint}</p>}
                  {hints > 1 && <p>{t.secondHint}</p>}
                </div>
                <Button
                  variant="ghost"
                  icon={<Lightbulb aria-hidden="true" />}
                  label={hints === 2 ? t.hideHints : t.hint}
                  onClick={() => setHints((hints + 1) % 3)}
                />
              </div>
              {prediction === 8 && (
                <a
                  data-link-action="primary"
                  href={href('screens-laboratory--build')}
                >
                  {t.next}
                </a>
              )}
            </>
          }
        />
      </div>
    </div>
  )
}
function Library({ locale, href }: Context) {
  const t = learningCopy[locale]
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState('all')
  const rows = (
    [
      {
        name: t.inverse,
        detail: t.exerciseText,
        kind: 'single',
        view: 'exercise',
      },
      {
        name: t.setup,
        detail: t.membersText,
        kind: 'scenario',
        view: 'scenario',
      },
    ] as const
  ).filter(
    (row) =>
      (kind === 'all' || kind === row.kind) &&
      row.name
        .toLocaleLowerCase(locale)
        .includes(query.trim().toLocaleLowerCase(locale)),
  )
  return (
    <div data-learning-scene="">
      <header>
        <h1>{t.sectionLibrary}</h1>
        <p>{t.browse}</p>
      </header>
      <section data-learning-panel="" data-library="">
        <div data-library-filters="">
          <TextField label={t.find} value={query} onChange={setQuery} />
          <Select
            label={t.filter}
            value={kind}
            onChange={setKind}
            options={(['all', 'single', 'scenario'] as const).map((value) => ({
              value,
              label: t[value],
            }))}
          />
        </div>
        <ul data-learning-list="">
          {rows.map((row) => (
            <li key={row.view}>
              <a data-library-material="" href={href(link(row.view))}>
                <span data-material-icon="">
                  {row.kind === 'single' ? (
                    <BookOpen aria-hidden="true" />
                  ) : (
                    <Layers3 aria-hidden="true" />
                  )}
                </span>
                <span>
                  <small>{t[row.kind]}</small>
                  <strong>{row.name}</strong>
                </span>
                <ArrowUpRight aria-hidden="true" />
              </a>
              <p>{row.detail}</p>
            </li>
          ))}
        </ul>
        {rows.length === 0 && <p role="status">{t.none}</p>}
      </section>
    </div>
  )
}
function useScreenHeading(step: string | number | null) {
  const title = useRef<HTMLHeadingElement>(null)
  const previous = useRef(step)
  useEffect(() => {
    if (previous.current !== step) {
      previous.current = step
      title.current?.focus()
    }
  }, [step])
  return title
}
function Standalone({ locale, href, updated }: { updated: boolean } & Context) {
  const t = learningCopy[locale]
  const [edition, setEdition] = useState<1 | 2 | null>(updated ? null : 1)
  const title = useScreenHeading(edition)
  const [attempt, setAttempt] = useState<Attempt>(
    updated ? { value: '3', result: null } : empty,
  )
  return (
    <div data-learning-scene="">
      <header>
        <a data-journey-back="" href={href(link('library'))}>
          <ArrowLeft aria-hidden="true" />
          {t.sectionLibrary}
        </a>
        <h1 ref={title} tabIndex={-1}>
          {edition === null ? t.revision : t.inverse}
        </h1>
        {edition === null && <p>{t.revisionText}</p>}
      </header>
      {edition === null ? (
        <section data-learning-panel="">
          <h2>{t.inverse}</h2>
          <div data-learner-actions="">
            <Button label={t.old} onClick={() => setEdition(1)} />
            <Button
              label={t.fresh}
              variant="secondary"
              onClick={() => {
                setEdition(2)
                setAttempt(empty)
              }}
            />
          </div>
        </section>
      ) : (
        <section data-learning-panel="">
          <p data-meta="">
            {t.edition} {edition}
          </p>
          <p data-problem-context="">{t.inverseContext}</p>
          <NumberAttempt
            locale={locale}
            attempt={attempt}
            update={setAttempt}
            expected={4}
          />
        </section>
      )}
    </div>
  )
}
function Scenario({
  locale,
  href,
  initialMember,
}: { initialMember: boolean } & Context) {
  const t = learningCopy[locale]
  const [member, setMember] = useState<'a' | 'b' | null>(
    initialMember ? 'a' : null,
  )
  const title = useScreenHeading(member)
  const [attempts, setAttempts] = useState({ a: empty, b: empty })
  return (
    <div data-learning-scene="">
      <header>
        <a data-journey-back="" href={href(link('library'))}>
          <ArrowLeft aria-hidden="true" />
          {t.sectionLibrary}
        </a>
        <p data-meta="">{t.scenario}</p>
        <h1 ref={title} tabIndex={-1}>
          {member === null ? t.setup : member === 'a' ? t.memberA : t.memberB}
        </h1>
      </header>
      {member === null ? (
        <section data-learning-panel="">
          <h2>{t.shared}</h2>
          <p>{t.context}</p>
          <p>{t.choice}</p>
          <div data-learner-actions="">
            {(['a', 'b'] as const).map((id) => (
              <Button
                key={id}
                variant="secondary"
                label={id === 'a' ? t.memberA : t.memberB}
                onClick={() => setMember(id)}
              />
            ))}
          </div>
        </section>
      ) : (
        <section data-learning-panel="">
          <Disclosure label={t.shared}>
            <p>{t.context}</p>
          </Disclosure>
          <h2>{member === 'a' ? t.qa : t.qb}</h2>
          <NumberAttempt
            locale={locale}
            attempt={attempts[member]}
            update={(answer) => setAttempts({ ...attempts, [member]: answer })}
            expected={member === 'a' ? 8 : 4}
          />
          <div>
            <Button
              label={t.returnTo}
              variant="secondary"
              onClick={() => setMember(null)}
            />
          </div>
        </section>
      )}
    </div>
  )
}
export function LearningScene({
  view,
  locale,
  href,
}: { view: LearningView } & Context) {
  if (view === 'home' || view === 'returning')
    return (
      <LearnerHome
        locale={locale}
        returning={view === 'returning'}
        links={{
          lab: href('screens-laboratory--build'),
          academy: href(link('academy')),
          library: href(link('library')),
        }}
      />
    )
  if (view === 'academy' || view === 'lesson')
    return <Academy locale={locale} href={href} lesson={view === 'lesson'} />
  if (view === 'library') return <Library locale={locale} href={href} />
  if (view === 'exercise' || view === 'revision')
    return (
      <Standalone locale={locale} href={href} updated={view === 'revision'} />
    )
  if (view === 'scenario' || view === 'scenario-member')
    return (
      <Scenario
        locale={locale}
        href={href}
        initialMember={view === 'scenario-member'}
      />
    )
  const t = learningCopy[locale]
  return (
    <div data-learning-scene="">
      <header>
        <h1>{t.absent}</h1>
        <p>{t.absentText}</p>
      </header>
      <div>
        <a data-link-action="primary" href={href(link('library'))}>
          {t.back}
        </a>
      </div>
    </div>
  )
}
