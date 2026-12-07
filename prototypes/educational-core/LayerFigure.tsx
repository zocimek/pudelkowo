import { TrayDrawing } from '../../src/design-system/learner/TrayFigure'
import type { Locale } from '../../src/locales'
import { copy } from './journey-copy'
export function LayerFigure({
  locale,
  collected = 0,
}: {
  locale: Locale
  collected?: number
}) {
  const t = copy(locale),
    count = 3 - collected
  const caption = t('layerCaption')
    .replace('{n}', String(count))
    .replace('{b}', String(collected * 4))
  return (
    <figure data-counting-trays="">
      <TrayDrawing
        label={caption}
        trays={[
          [174, 33, count],
          [99, 72, count],
          [248, 72, count],
          [174, 111, count],
        ]}
      />
      <figcaption>{caption}</figcaption>
    </figure>
  )
}
