import { useEffect, useRef, useState } from 'react'
import type { Locale } from '../../src/locales'
import { Button } from '../../src/components/base/Button'
import { MemoryBox } from '../../src/components/product/MemoryBox'
import { simulate, type Row } from '../educational-core/program'
import { copy } from './copy'
import { plain } from './model'
import type { Direction } from './Workshop'

// A first guest visit. The hidden first row only prepares A = 2, so the
// visible step uses the same simulation as the workshop.
const instruction: Row = ['Zwiększ', 'A', '1']
const frames = simulate([['Ustaw', 'A', '2'], instruction], 0).frames
const others = [
  'trays',
  'library',
  'lessons',
  'practice',
  'progress',
  'account',
] as const

export function Home({
  direction,
  locale,
  workshop,
}: {
  direction: Direction
  locale: Locale
  workshop: string
}) {
  const t = copy(locale)
  const [stepped, setStepped] = useState(false)
  const open = useRef<HTMLAnchorElement>(null)
  useEffect(() => {
    if (stepped) open.current?.focus()
  }, [stepped])
  const before = frames[1]!.boxes.A,
    after = frames[2]!.boxes.A
  return (
    <div className="dd dd-home" data-direction={direction} lang={locale}>
      <header className="dd-bar">
        <span className="dd-brand">Pudełkowo</span>
      </header>
      <main className="dd-try">
        <h1>{t('homeHeading')}</h1>
        <dl className="dd-boxes" data-pointed="A">
          <MemoryBox
            letter="A"
            locale={locale}
            value={stepped ? after : before}
            previous={stepped ? before : undefined}
          />
        </dl>
        <ol className="dd-blocks dd-solo">
          <li
            className="dd-block"
            data-executed={stepped}
            aria-current={stepped ? undefined : 'step'}
          >
            <span className="dd-sentence">
              <code>{plain(instruction, t)}</code>
            </span>
            <small className="dd-effect" role="status">
              {stepped && (
                <>
                  A: {before} → {after}
                </>
              )}
            </small>
          </li>
        </ol>
        <div className="dd-primary">
          {stepped ? (
            <a ref={open} className="dd-cta" href={workshop}>
              {t('openWorkshop')}
            </a>
          ) : (
            <Button label={t('homeStep')} onClick={() => setStepped(true)} />
          )}
        </div>
      </main>
      <nav className="dd-more" aria-labelledby={direction + '-more'}>
        <h2 id={direction + '-more'}>{t('more')}</h2>
        <ul>
          {others.map((key) => (
            <li key={key}>
              <a href="#">{t(key)}</a>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
