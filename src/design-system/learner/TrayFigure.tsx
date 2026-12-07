import type { Locale } from '../../locales'
import { learnerCopy } from '../../locales/learner'

export function TrayFigure({
  locale,
  collected = 0,
}: {
  locale: Locale
  collected?: number
}) {
  const t = learnerCopy[locale]
  return (
    <figure data-counting-trays="">
      <svg
        viewBox="0 0 352 176"
        role="img"
        aria-label={
          t.trayCaption +
          '. ' +
          t.emptyTrays +
          ': ' +
          collected +
          '. ' +
          t.countBox +
          ': ' +
          collected * 4
        }
        strokeLinejoin="round"
      >
        {[
          [93, 92],
          [173, 52],
          [247, 92],
        ].map(([x, y], i) => (
          <g key={x} transform={'translate(' + x + ' ' + y + ')'}>
            <path data-tray-part="top" d="M-58 0 0-29 58 0 0 29Z" />
            <path data-tray-part="front" d="M-58 0 0 29v12L-58 12Z" />
            <path data-tray-part="side" d="M58 0 0 29v12l58-29Z" />
            {i >= collected &&
              [
                [0, -13],
                [22, -2],
                [-22, -2],
                [0, 9],
              ].map(([cx, cy]) => (
                <g
                  key={cx + ',' + cy}
                  transform={'translate(' + cx + ' ' + cy + ')'}
                >
                  <path data-tray-part="edge" d="M-9 0v5a9 4.5 0 0 0 18 0V0" />
                  <ellipse data-tray-part="counter" rx="9" ry="4.5" />
                </g>
              ))}
          </g>
        ))}
      </svg>
      <figcaption>{t.trayCaption}</figcaption>
    </figure>
  )
}
