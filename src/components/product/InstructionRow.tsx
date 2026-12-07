import { Button } from '../base/Button'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Locale } from '../../locales'
import { labCopy } from '../../locales/lab'

export type InstructionRowProps = {
  line: number
  locale: Locale
  executed: boolean
  next: boolean
  children: ReactNode
  onRemove?: () => void
  lineControl?: ReactNode
  moveControls?: ReactNode
  removeLabel?: string
  notice?: ReactNode
}
export function InstructionRow({
  line,
  locale,
  executed,
  next,
  children,
  onRemove,
  lineControl,
  moveControls,
  removeLabel,
  notice,
}: InstructionRowProps) {
  const copy = labCopy[locale]
  const number = String(line).padStart(2, '0')
  const markers = (
    <>
      {executed && <small>{copy.executed}</small>}
      {next && <small>{copy.next}</small>}
    </>
  )
  if (!onRemove) {
    return (
      <li
        lang={locale}
        data-instruction=""
        data-executed={executed}
        aria-current={next ? 'step' : undefined}
      >
        <span data-row-number="">{number}</span>
        <span data-trace-sentence="">
          {children}
          {(executed || next) && <span data-row-markers="">{markers}</span>}
        </span>
      </li>
    )
  }
  return (
    <fieldset
      lang={locale}
      data-instruction=""
      data-executed={executed}
      aria-current={next ? 'step' : undefined}
    >
      <legend className="sr-only">
        {copy.line} {number}
        {executed && ' · ' + copy.executed}
        {next && ' · ' + copy.next}
      </legend>
      <span data-row-gutter="">
        {lineControl ?? <span data-row-number="">{number}</span>}
        {moveControls}
      </span>
      <div data-row-sentence="">{children}</div>
      <Button
        iconOnly
        density="compact"
        variant="ghost"
        label={removeLabel ?? copy.remove + ' ' + number}
        icon={<X />}
        onClick={onRemove}
      />
      {(executed || next) && <span data-row-markers="">{markers}</span>}
      {notice}
    </fieldset>
  )
}
