import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { Locale } from '../../src/locales'
import { copy, type Key, type Translate } from './copy'
import type { Direction } from './Workshop'

// Each role is shown on a real fragment of the workshop. Colours and contrast
// are measured from the rendered sample, so both themes report actual values.
type Probe = { fg: string; bg: string; from: 'text' | 'border' | 'outline' }
const roles = (t: Translate): readonly [Key, Probe['from'], ReactNode][] => [
  ['roleCanvas', 'text', <span className="dd-swatch-canvas">Aa</span>],
  ['roleText', 'text', <span className="dd-text">Zwiększ B o 7</span>],
  [
    'roleSecondary',
    'text',
    <small className="dd-secondary">{t('more')}</small>,
  ],
  [
    'roleAction',
    'text',
    <span className="dd-sample-action" data-control="button">
      {t('step')}
    </span>,
  ],
  [
    'roleEditable',
    'text',
    <span className="dd-fragment" data-kind="number">
      7
    </span>,
  ],
  ['roleBoundary', 'border', <span className="dd-sample-boundary">B</span>],
  [
    'roleSelected',
    'border',
    <span className="dd-block dd-sample-block" data-selected="true">
      2 · Zwiększ B o 7
    </span>,
  ],
  [
    'roleExecuted',
    'text',
    <small className="dd-effect">{t('done')} · B: 2 → 9</small>,
  ],
  ['roleNext', 'text', <small className="dd-next">{t('next')}</small>],
  ['roleChanged', 'text', <span className="dd-sample-changed">B: 2 → 9</span>],
  ['roleSuccess', 'text', <span className="dd-success">{t('success')}</span>],
  ['roleError', 'text', <span className="dd-error">{t('error')}</span>],
  [
    'roleFocus',
    'outline',
    <span className="dd-sample-focus">{t('step')}</span>,
  ],
]

export function Roles({
  direction,
  locale,
}: {
  direction: Direction
  locale: Locale
}) {
  const t = copy(locale)
  const list = roles(t)
  const table = useRef<HTMLTableSectionElement>(null)
  const [probes, setProbes] = useState<(Probe | null)[]>([])
  useLayoutEffect(() => {
    const measure = () =>
      setProbes(
        [...(table.current?.querySelectorAll('[data-sample]') ?? [])].map(
          (cell, i) => {
            const sample = cell.firstElementChild
            return sample ? probe(sample, list[i]![1]) : null
          },
        ),
      )
    measure()
    const watch = new MutationObserver(measure)
    watch.observe(document.documentElement, { attributes: true })
    return () => watch.disconnect()
    // The sample list depends only on the language.
  }, [locale])
  return (
    <div className="dd dd-roles" data-direction={direction} lang={locale}>
      <h1>{t('rolesTitle')}</h1>
      <table>
        <thead>
          <tr>
            <th scope="col">{t('role')}</th>
            <th scope="col">{t('sample')}</th>
            <th scope="col">{t('colors')}</th>
            <th scope="col">{t('ratio')}</th>
          </tr>
        </thead>
        <tbody ref={table}>
          {list.map(([key, , sample], i) => {
            const p = probes[i]
            return (
              <tr key={key}>
                <th scope="row">{t(key)}</th>
                <td data-sample="">{sample}</td>
                <td>
                  {p && (
                    <code>
                      {hex(p.fg)} / {hex(p.bg)}
                    </code>
                  )}
                </td>
                <td>{p && ratio(p.fg, p.bg).toFixed(2) + ':1'}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function probe(el: Element, from: Probe['from']): Probe {
  const style = getComputedStyle(el)
  const fg =
    from === 'border'
      ? style.borderInlineStartColor
      : from === 'outline'
        ? style.outlineColor
        : style.color
  return { fg, bg: background(el), from }
}
function background(el: Element | null): string {
  for (let node = el; node; node = node.parentElement) {
    const color = getComputedStyle(node).backgroundColor
    if (channels(color)[3] !== 0) return color
  }
  return 'rgb(255, 255, 255)'
}
function channels(color: string) {
  const parts = color.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 1]
  return [parts[0]!, parts[1]!, parts[2]!, parts[3] ?? 1] as const
}
const hex = (color: string) =>
  '#' +
  channels(color)
    .slice(0, 3)
    .map((v) => Math.round(v).toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()
function luminance(color: string) {
  const [r, g, b] = channels(color)
    .slice(0, 3)
    .map((v) => {
      const c = v / 255
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}
export function ratio(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi! + 0.05) / (lo! + 0.05)
}
