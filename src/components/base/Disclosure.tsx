import type { ReactNode } from 'react'

export type DisclosureProps = {
  label: string
  children: ReactNode
}

export function Disclosure({ label, children }: DisclosureProps) {
  return (
    <details data-control="disclosure">
      <summary>{label}</summary>
      {children}
    </details>
  )
}
