import type { ReactNode } from 'react'
import type { Locale } from '../../locales'
import { Disclosure } from '../base/Disclosure'

export type TaskInstructionsProps = {
  locale: Locale
  label: string
  summary?: string
  illustration?: ReactNode
  initialOpen?: boolean
  children: ReactNode
}

export function TaskInstructions({
  locale,
  label,
  summary,
  illustration,
  initialOpen = true,
  children,
}: TaskInstructionsProps) {
  return (
    <div data-task-instructions="" data-labor-anatomy="task" lang={locale}>
      <Disclosure
        initialOpen={initialOpen}
        label={
          <>
            {label}
            {summary && <span data-task-summary=""> {summary}</span>}
          </>
        }
      >
        <div data-task-layout="">
          <div data-task-body="">{children}</div>
          {illustration && <div data-task-illustration="">{illustration}</div>}
        </div>
      </Disclosure>
    </div>
  )
}
