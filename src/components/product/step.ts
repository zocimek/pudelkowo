import type { Locale } from '../../locales'
import { labCopy } from '../../locales/lab'

export const letters = ['A', 'B', 'C', 'D'] as const
export type Snapshot = {
  boxes: Record<(typeof letters)[number], number>
  consumed: number
  output: string
  next: number | null
  branch: boolean | null
}
export type StepObservation = {
  previous: Snapshot
  current: Snapshot
  executed: { line: number; name: string }
  program: readonly string[]
}

export function formatStep(
  { previous, current, executed, program }: StepObservation,
  locale: Locale,
) {
  const copy = labCopy[locale]
  const effects: string[] = []
  for (const letter of letters) {
    if (previous.boxes[letter] !== current.boxes[letter])
      effects.push(
        letter + ' ' + previous.boxes[letter] + ' → ' + current.boxes[letter],
      )
  }
  if (current.consumed !== previous.consumed)
    effects.push(copy.input + ' +' + (current.consumed - previous.consumed))
  const appended = current.output.slice(previous.output.length)
  if (appended.length)
    effects.push(copy.appended + ' ' + JSON.stringify(appended))
  const destination =
    current.next === null
      ? copy.finish
      : copy.line + ' ' + current.next + ' · ' + program[current.next - 1]
  if (current.branch !== null)
    effects.push((current.branch ? copy.yes : copy.no) + ' → ' + destination)
  if (effects.length === 0) effects.push(copy.unchanged)
  return {
    instruction:
      copy.executed +
      ' · ' +
      copy.line +
      ' ' +
      executed.line +
      ' · ' +
      executed.name,
    effects,
    next: current.next === null ? copy.end : copy.next + ' · ' + destination,
  }
}
