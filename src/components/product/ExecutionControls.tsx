import type { ReactNode } from 'react'

export function ExecutionControls({
  label,
  playback,
  run,
  navigation,
}: {
  label: string
  playback: ReactNode
  run?: ReactNode
  navigation?: ReactNode
}) {
  return (
    <div role="group" aria-label={label} data-execution-controls="">
      <div data-execution-playback="">{playback}</div>
      {run && <div data-execution-run="">{run}</div>}
      {navigation && <div data-execution-navigation="">{navigation}</div>}
    </div>
  )
}
