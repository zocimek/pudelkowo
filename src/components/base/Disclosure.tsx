import type { ReactNode } from 'react'

export type DisclosureProps = {
  label: ReactNode
  initialOpen?: boolean
  children: ReactNode
}

export function Disclosure({ label, initialOpen, children }: DisclosureProps) {
  return (
    <details data-control="disclosure" open={initialOpen}>
      <summary>{label}</summary>
      {children}
    </details>
  )
}
