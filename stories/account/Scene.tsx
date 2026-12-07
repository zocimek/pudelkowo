import { useEffect, useRef, type ReactNode } from 'react'
import type { Locale } from '../../src/locales'
import { accountCopy, type AccountCopy } from './copy'
import './account.css'

export type NoticeKey =
  | 'resent'
  | 'resetDone'
  | 'revoked'
  | 'otherAlias'
  | 'imported'
  | 'recovered'
  | 'synced'

export function Scene({
  title,
  locale,
  note,
  notice,
  children,
}: {
  title: keyof AccountCopy
  locale: Locale
  notice?: NoticeKey | null
  note: string
  children: ReactNode
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  const previous = useRef(title)
  useEffect(() => {
    if (previous.current !== title) heading.current?.focus()
    previous.current = title
  }, [title])
  return (
    <section data-account-scene="">
      <h1 tabIndex={-1} ref={heading}>
        {accountCopy[locale][title]}
      </h1>
      <p data-fixture-note="">{note}</p>
      <div data-account-panel="">
        {children}
        {notice !== undefined && (
          <div
            role="status"
            aria-relevant="additions"
            className={notice ? '' : 'sr-only'}
          >
            {notice && <p key={notice}>{accountCopy[locale][notice]}</p>}
          </div>
        )}
      </div>
    </section>
  )
}
