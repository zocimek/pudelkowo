import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Locale } from '../../src/locales'
import { Button } from '../../src/components/base/Button'
import { Disclosure } from '../../src/components/base/Disclosure'
import { TextField } from '../../src/components/base/TextField'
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
  const rejected = !!verdict && verdict !== 'success'
  const form = useRef<HTMLFormElement>(null)
  const success = useRef<HTMLParagraphElement>(null)
  const [submits, setSubmits] = useState(0)
  // The live region is cleared on every submission and filled after the commit,
  // so an identical repeated rejection is announced again.
  const [armed, setArmed] = useState(rejected)
  useLayoutEffect(() => {
    const input = form.current?.querySelector('input')
    input?.setAttribute('aria-describedby', 'letter-question')
    input?.setAttribute('aria-invalid', String(rejected))
  })
  useEffect(() => {
    if (!submits) return
    if (verdict === 'success') success.current?.focus()
    else {
      setArmed(true)
      form.current?.querySelector('input')?.focus()
    }
  }, [submits])
  const text =
    verdict === 'blank'
      ? t.blank
      : verdict === 'integer'
        ? t.integer
        : verdict === 'wrong'
          ? tx('aWrong')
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
          setArmed(false)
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
        <div
          id="letter-result"
          data-feedback={
            verdict === 'success' ? 'success' : verdict ? 'error' : 'empty'
          }
        >
          <p key={locale} id="letter-message" role="status">
            {rejected && armed ? text : ''}
          </p>
          <p id="letter-success" ref={success} tabIndex={-1}>
            {verdict === 'success' ? tx('aRight') : ''}
          </p>
        </div>
      </form>
      <Disclosure label={tx('hint')}>
        <p>{tx('aHint')}</p>
      </Disclosure>
    </>
  )
}
