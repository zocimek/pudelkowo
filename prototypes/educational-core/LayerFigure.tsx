import { TrayDrawing } from '../../src/design-system/learner/TrayFigure'
import type { Locale } from '../../src/locales'
import { copy } from './journey-copy'

const TRAY_TOKENS = 4
const positions = [
  [93, 92],
  [173, 52],
  [247, 92],
] as const

export function LayerFigure({
  locale,
  collected = 0,
  showBox = false,
}: {
  locale: Locale
  /** Number of trays already emptied into box B. */
  collected?: number
  /** Add the "emptied trays / box B" sentence. Only the Lab and Academy use it. */
  showBox?: boolean
}) {
  const t = copy(locale)
  const caption = showBox
    ? t('layerCaption') +
      '. ' +
      t('layerBox')
        .replace('{c}', String(collected))
        .replace('{b}', String(collected * TRAY_TOKENS))
    : t('layerCaption')
  return (
    <figure data-counting-trays="">
      <TrayDrawing
        label={caption}
        trays={positions.map(([x, y], i) => [
          x,
          y,
          i >= collected ? TRAY_TOKENS : 0,
        ])}
      />
      <figcaption>{caption}</figcaption>
    </figure>
  )
}
