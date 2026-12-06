import type { ReactNode } from 'react'
export type FeedbackProps = {
  state: 'empty' | 'success' | 'error'
  message: string
  recovery?: ReactNode
}
export function Feedback({ state, message, recovery }: FeedbackProps) {
  return (
    <div data-feedback={state}>
      <p role="status" aria-atomic="true">
        {message}
      </p>
      {recovery}
    </div>
  )
}
