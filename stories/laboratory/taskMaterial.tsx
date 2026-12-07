import type { ReactNode } from 'react'
import { TrayFigure } from '../../src/design-system/learner/TrayFigure'
import type { Locale } from '../../src/locales'
import { labText } from './copy'
import type { Preset } from './fixtures'

export const materialVariants = [
  'short',
  'extended',
  'withoutIllustration',
] as const
export type MaterialVariant = (typeof materialVariants)[number]

type TaskMaterial = {
  summary?: string
  illustration?: ReactNode
  body: ReactNode
}

const pl = {
  traySummary: 'Oblicz łączną liczbę żetonów.',
  textSummary: 'Wypisz napis z dokładnymi odstępami.',
  reasoning: 'Jak zmienia się suma?',
  repeatedGroups:
    'Liczba na wejściu mówi, ile żetonów leży na jednej tacy. Każda kolejna taca dodaje do sumy tę samą liczbę.',
  formula:
    'Oznacz liczbę żetonów na jednej tacy przez n. Po opróżnieniu trzech tac liczba zebranych żetonów wynosi',
  strategy: 'Możesz policzyć żetony po kolei',
  readOnce: 'Wczytaj liczbę z jednej tacy.',
  countAll: 'Dolicz tę samą liczbę żetonów za każdą z trzech tac.',
  printTotal: 'Wypisz wyłącznie końcową sumę.',
  table: 'Zbieranie żetonów, gdy na każdej tacy są 4 żetony',
  trays: 'Opróżnione tace',
  total: 'Zebrane żetony',
}
const content: Record<Locale, typeof pl> = {
  pl,
  en: {
    traySummary: 'Find the total number of counters.',
    textSummary: 'Print the text with its exact spacing.',
    reasoning: 'How does the total change?',
    repeatedGroups:
      'The input tells you how many counters are on one tray. Each new tray adds the same number to the total.',
    formula:
      'Let n be the number of counters on one tray. After you empty three trays, the number of counters you have collected is',
    strategy: 'You can count the counters in order',
    readOnce: 'Read the number on one tray.',
    countAll: 'Add that many counters for each of the three trays.',
    printTotal: 'Print only the final total.',
    table: 'Collecting counters when each tray holds 4',
    trays: 'Trays emptied',
    total: 'Counters collected',
  },
}

function Example({
  locale,
  number,
  input,
  output,
}: {
  locale: Locale
  number?: number
  input: string
  output: string
}) {
  const t = labText[locale]
  return (
    <div data-labor-example="">
      <strong>
        {t.example}
        {number && ' ' + number}
      </strong>
      <dl>
        <div>
          <dt>{t.input}</dt>
          <dd>{input || t.emptyInput}</dd>
        </div>
        <div>
          <dt>{t.output}</dt>
          <dd>
            <pre data-output="">{output}</pre>
          </dd>
        </div>
      </dl>
    </div>
  )
}

const collectingCounts = [
  [1, 4],
  [2, 8],
  [3, 12],
] as const

function TrayExplanation({ locale }: { locale: Locale }) {
  const t = content[locale]
  return (
    <>
      <h2>{t.reasoning}</h2>
      <p>{t.repeatedGroups}</p>
      <p>
        {t.formula}{' '}
        <span>
          <var>n</var> + <var>n</var> + <var>n</var> = 3 × <var>n</var>
        </span>
        .
      </p>
      <table>
        <caption>{t.table}</caption>
        <thead>
          <tr>
            <th scope="col">{t.trays}</th>
            <th scope="col">{t.total}</th>
          </tr>
        </thead>
        <tbody>
          {collectingCounts.map(([trays, count]) => (
            <tr key={trays}>
              <th scope="row">{trays}</th>
              <td>{count}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2>{t.strategy}</h2>
      <ol>
        <li>{t.readOnce}</li>
        <li>{t.countAll}</li>
        <li>{t.printTotal}</li>
      </ol>
    </>
  )
}

export function taskMaterial(
  preset: Preset,
  locale: Locale,
  variant: MaterialVariant = 'short',
): TaskMaterial | null {
  const t = labText[locale]
  const copy = content[locale]
  switch (preset) {
    case 'scratch':
    case 'empty':
    case 'error':
    case 'limit':
    case 'longValue':
    case 'longProgram':
      return null
    case 'branchTrue':
    case 'branchFalse':
      return {
        body: (
          <>
            <p>{t.branchPrompt}</p>
            <Example locale={locale} input="2" output="0" />
          </>
        ),
      }
    case 'whitespace':
      return {
        summary: copy.textSummary,
        body: (
          <>
            <p>{t.spacePrompt}</p>
            <Example locale={locale} input="" output={'A  B\n'} />
          </>
        ),
      }
    default:
      return {
        summary: copy.traySummary,
        illustration:
          variant === 'withoutIllustration' ? undefined : (
            <TrayFigure locale={locale} />
          ),
        body: (
          <>
            <p>{t.prompt}</p>
            {variant === 'extended' ? (
              <>
                <TrayExplanation locale={locale} />
                <div data-task-examples="">
                  <Example locale={locale} number={1} input="4" output="12" />
                  <Example locale={locale} number={2} input="9" output="27" />
                </div>
              </>
            ) : (
              <Example locale={locale} input="4" output="12" />
            )}
          </>
        ),
      }
  }
}
