import { useState } from 'react'
import type { Locale } from '../../src/locales'
import { Button } from '../../src/components/base/Button'
import { Disclosure } from '../../src/components/base/Disclosure'
import { TextField } from '../../src/components/base/TextField'
import { Feedback } from '../../src/components/product/Feedback'
import { copy } from './journey-copy'
import { pl, en } from './messages'
import { judgeInteger, type Verdict } from './typedAnswer'

const ANSWER = 4

/** The typed question about A on the scenario page (s02). */
export function ScenarioQuestion({ locale }: { locale: Locale }) {
  const tx = copy(locale),
    t = locale === 'pl' ? pl : en
  const [value, setValue] = useState('')
  const [verdict, setVerdict] = useState<Verdict | null>(null)
  const message =
    verdict === 'blank'
      ? t.blank
      : verdict === 'integer'
        ? t.integer
        : verdict === 'wrong'
          ? tx('aWrong')
          : verdict === 'success'
            ? tx('aRight')
            : ''
  return (
    <>
      <p>
        {tx('byTray')}: <samp>4 + 4 + 4 = 12</samp>
      </p>
      <p>
        <samp>A + A + A = 12</samp>
      </p>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          setVerdict(judgeInteger(value, ANSWER))
        }}
      >
        <p>{tx('aQuestion')}</p>
        <TextField
          label={t.answer}
          value={value}
          onChange={(next) => {
            setValue(next)
            setVerdict(null)
          }}
        />
        <Button label={t.check} type="submit" />
        <Feedback
          state={
            verdict === 'success' ? 'success' : verdict ? 'error' : 'empty'
          }
          message={message}
        />
      </form>
      <Disclosure label={tx('hint')}>
        <p>{tx('aHint')}</p>
      </Disclosure>
    </>
  )
}
