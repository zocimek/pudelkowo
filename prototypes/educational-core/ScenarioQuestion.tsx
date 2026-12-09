import { useLayoutEffect, useRef, useState } from 'react'
import type { Locale } from '../../src/locales'
import { Button } from '../../src/components/base/Button'
import { Disclosure } from '../../src/components/base/Disclosure'
import { TextField } from '../../src/components/base/TextField'
import { Feedback } from '../../src/components/product/Feedback'
import { copy } from './journey-copy'
import { pl, en } from './messages'
import { judgeInteger, type Verdict } from './typedAnswer'

export const LETTER_ANSWER = 4

export type LetterAttempt = { raw: string; verdict: Verdict | null }

/**
 * The typed question about A on the scenario page (s02). The attempt is owned
 * by the parent so it follows the same owner and session scope as the other
 * exercise attempts.
 */
export function ScenarioQuestion({
  locale,
  attempt,
  onChange,
}: {
  locale: Locale
  attempt: LetterAttempt
  onChange: (attempt: LetterAttempt) => void
}) {
  const tx = copy(locale),
    t = locale === 'pl' ? pl : en
  const { raw, verdict } = attempt
  const form = useRef<HTMLFormElement>(null)
  const result = useRef<HTMLDivElement>(null)
  const [submits, setSubmits] = useState(0)
  useLayoutEffect(() => {
    form.current
      ?.querySelector('input')
      ?.setAttribute('aria-describedby', 'letter-question letter-result')
  })
  useLayoutEffect(() => {
    if (!submits) return
    if (verdict === 'success') result.current?.focus()
    else form.current?.querySelector('input')?.focus()
  }, [submits])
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
        ref={form}
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          onChange({ raw, verdict: judgeInteger(raw, LETTER_ANSWER) })
          setSubmits((n) => n + 1)
        }}
      >
        <p id="letter-question">{tx('aQuestion')}</p>
        <TextField
          label={t.answer}
          value={raw}
          onChange={(next) => onChange({ raw: next, verdict: null })}
        />
        <Button label={t.check} type="submit" />
        <div id="letter-result" ref={result} tabIndex={-1}>
          <Feedback
            locale={locale}
            state={
              verdict === 'success' ? 'success' : verdict ? 'error' : 'empty'
            }
            message={message}
          />
        </div>
      </form>
      <Disclosure label={tx('hint')}>
        <p>{tx('aHint')}</p>
      </Disclosure>
    </>
  )
}
