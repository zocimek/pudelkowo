import { useEffect, useRef, type ReactNode } from 'react'
import './account.css'

export function Scene({
  title,
  note,
  children,
}: {
  title: string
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
        {title}
      </h1>
      <p data-fixture-note="">{note}</p>
      <div data-account-panel="">{children}</div>
    </section>
  )
}
