import type { ReactNode } from 'react'
export type LearningProps = {
  question: string
  context?: ReactNode
  attempt: ReactNode
  result: ReactNode
  hint?: ReactNode
}
export function Learning({
  question,
  context,
  attempt,
  result,
  hint,
}: LearningProps) {
  return (
    <main data-learning="">
      <h1>{question}</h1>
      {context}
      {attempt}
      {result}
      {hint}
    </main>
  )
}
