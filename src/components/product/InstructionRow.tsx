import type { ReactNode } from 'react'
import type { Locale } from '../../locales'
import { labCopy } from '../../locales/lab'
import { Button } from '../base/Button'
export type InstructionRowProps = {
  line: number
  locale: Locale
  executed: boolean
  next: boolean
  children: ReactNode
  onRemove: () => void
}
export function InstructionRow({
  line,
  locale,
  executed,
  next,
  children,
  onRemove,
}: InstructionRowProps) {
  const copy = labCopy[locale]
  return (
    <fieldset
      data-instruction=""
      data-executed={executed}
      aria-current={next ? 'step' : undefined}
    >
      <legend>
        {copy.line} {line}
        {executed && ' · ' + copy.executed}
        {next && ' · ' + copy.next}
      </legend>
      {children}
      <Button label={copy.remove + ' ' + line} onClick={onRemove} />
    </fieldset>
  )
}
