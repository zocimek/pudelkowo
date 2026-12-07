import type { ReactNode } from 'react'
export type LabProps = {
  prompt: string
  action: ReactNode
  summary: ReactNode
  input: ReactNode
  memory: ReactNode
  editor: ReactNode
  output: ReactNode
  trace: ReactNode
}
export function Lab({
  prompt,
  action,
  summary,
  input,
  memory,
  editor,
  output,
  trace,
}: LabProps) {
  return (
    <main data-lab="">
      <div data-step-group="">
        <h1>{prompt}</h1>
        <div data-pattern-playback="">{action}</div>
        {summary}
      </div>
      {input}
      {memory}
      {editor}
      {output}
      {trace}
    </main>
  )
}
