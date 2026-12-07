import type { ReactNode } from 'react'
import type { Locale } from '../../locales'
export type FeedbackProps = {
  locale?: Locale
  state: 'empty' | 'success' | 'error'
  message: string
  recovery?: ReactNode
}
export function Feedback({ locale, state, message, recovery }: FeedbackProps) {
  return (
    <div data-feedback={state}>
      <p key={locale} role="status" aria-atomic="true">
        {message}
      </p>
      {recovery}
    </div>
  )
}
