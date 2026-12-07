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
        <div data-box-face="">
          <svg
            aria-hidden="true"
            focusable="false"
            viewBox="0 0 120 64"
            preserveAspectRatio="none"
          >
            <path data-box-top="" d="M2 14 12 2h106l-10 12Z" />
            <path data-box-side="" d="m108 14 10-12v47l-10 13Z" />
            <path data-box-front="" d="M2 14h106v48H2Z" />
          </svg>
          <strong>{value}</strong>
        </div>
        {previous !== undefined && previous !== value && (
          <span>
            {copy.previous} {previous}
          </span>
        )}
      </dd>
    </div>
  )
}
