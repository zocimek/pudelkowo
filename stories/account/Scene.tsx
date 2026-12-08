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
  return (
    <AccountPanel
      viewKey={title}
      heading={accountCopy[locale][title]}
      note={note}
    >
      {children}
      {notice !== undefined && (
        <div key={locale} role="status" className={notice ? '' : 'sr-only'}>
          {notice && <p key={notice}>{accountCopy[locale][notice]}</p>}
        </div>
      )}
    </AccountPanel>
  )
}
export function AccountPanel({
  heading: title,
  back,
  viewKey,
  focusOnMount = false,
  note,
  children,
}: {
  viewKey?: string
  focusOnMount?: boolean
  heading: string
  back?: ReactNode
  note?: string
  children: ReactNode
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  const previous = useRef(focusOnMount ? undefined : viewKey)
  useEffect(() => {
    if (previous.current !== viewKey) heading.current?.focus()
    previous.current = viewKey
  }, [viewKey])
  return (
    <section data-account-scene="">
      {back && <nav data-access-back="">{back}</nav>}
      <h1 tabIndex={-1} ref={heading}>
        {title}
      </h1>
      {note && <p data-fixture-note="">{note}</p>}
      <div data-account-panel="">{children}</div>
    </section>
  )
}
