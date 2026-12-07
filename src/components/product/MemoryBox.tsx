import type { Locale } from '../../locales'
import { designCopy } from '../../locales/design'

export type MemoryBoxProps = {
  letter: 'A' | 'B' | 'C' | 'D'
  value: number
  previous?: number
  locale: Locale
}

export function MemoryBox({ letter, value, previous, locale }: MemoryBoxProps) {
  const copy = designCopy[locale]
  return (
    <div data-box={letter}>
      <dt>
        {copy.box} {letter}
      </dt>
      <dd>
        <strong>{value}</strong>
        {previous !== undefined && previous !== value && (
          <span>
            {copy.previous} {previous}
          </span>
        )}
      </dd>
    </div>
  )
}
