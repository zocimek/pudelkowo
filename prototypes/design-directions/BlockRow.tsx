import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { letters } from '../../src/components/product/step'
import { operations, type Row } from '../educational-core/program'
import type { Translate } from './copy'
import { numberIndex, usesNumber, type Field, type Workshop } from './model'

type Props = { w: Workshop; line: number; t: Translate; effect: string }

// One program block: grip | move pair | number | sentence | remove.
// The action columns are reserved on every block, so selecting a block never
// moves its number or sentence. Editable fragments carry a visible mark.
export function BlockRow({ w, line, t, effect }: Props) {
  const row = w.rows[line]!
  const [op, box] = row
  const n = line + 1
  const selected = w.selected === line
  const isNext = w.next === n
  const isExecuted = w.executed === n
  const editing = w.editing?.line === line ? w.editing.field : null
  const fragment = (field: Field, label: string, text: string, kind: string) =>
    editing === field ? (
      <FieldEditor
        w={w}
        line={line}
        field={field}
        t={t}
        label={label}
        value={field === 0 ? op : field === 1 ? box! : row[numberIndex(op)]!}
      />
    ) : (
      <button
        type="button"
        className="dd-fragment"
        data-kind={kind}
        data-field={line + '-' + field}
        onClick={() => w.edit(line, field)}
      >
        <span className="dd-sr">{label}: </span>
        {text}
      </button>
    )
  const opChip = fragment(0, t('opField', { n }), op, 'choice')
  const boxChip = fragment(1, t('boxField', { n }), box ?? '', 'choice')
  const numberChip = usesNumber(op)
    ? fragment(2, t('numberField', { n }), row[numberIndex(op)]!, 'number')
    : null
  return (
    <li
      className="dd-block"
      data-selected={selected}
      data-executed={isExecuted}
      aria-current={isNext ? 'step' : undefined}
      onClick={(e) => {
        if (
          e.target instanceof Element &&
          !e.target.closest('button,input,select')
        )
          w.select(line)
      }}
    >
      <span className="dd-grip" title={t('grip')} aria-hidden="true">
        ⠿
      </span>
      <span className="dd-moves">
        {selected && (
          <>
            <button
              type="button"
              aria-label={t('lineUp', { n })}
              disabled={line === 0}
              className="dd-up"
              onClick={() => w.move(line, line - 1)}
            />
            <button
              type="button"
              aria-label={t('lineDown', { n })}
              disabled={line === w.rows.length - 1}
              className="dd-down"
              onClick={() => w.move(line, line + 1)}
            />
          </>
        )}
      </span>
      <button
        type="button"
        className="dd-number"
        aria-label={t('line', { n })}
        aria-pressed={selected}
        onClick={() => w.select(line)}
      >
        {n}
      </button>
      <span className="dd-sentence">
        {sentence(row, t, opChip, boxChip, numberChip)}
      </span>
      <span className="dd-remove">
        {selected && (
          <button
            type="button"
            aria-label={t('remove', { n })}
            className="dd-delete"
            onClick={() => w.remove(line)}
          />
        )}
      </span>
      {isNext && <small className="dd-next">{t('next')}</small>}
      {isExecuted && (
        <small className="dd-effect">
          {t('done')} · {effect}
        </small>
      )}
    </li>
  )
}

function sentence(
  row: Row,
  t: Translate,
  op: ReactNode,
  box: ReactNode,
  number: ReactNode,
) {
  switch (row[0]) {
    case 'Ustaw':
      return (
        <>
          {op} {box} {t('toValue')} {number}
        </>
      )
    case 'Zwiększ':
    case 'Zmniejsz':
      return (
        <>
          {op} {box} {t('byValue')} {number}
        </>
      )
    case 'Jeżeli':
      return (
        <>
          {op} {box} {row[2]} {number}, {t('then')} {target(row[4]!, t)}.{' '}
          {t('otherwise')} {t('then')} {target(row[5]!, t)}.
        </>
      )
    case 'Skocz do':
      return (
        <>
          {op} {target(row[1]!, t)}
        </>
      )
    default:
      return (
        <>
          {op} {box}
        </>
      )
  }
}
const target = (raw: string, t: Translate) =>
  raw === 'end' ? t('end') : t('points', { n: raw })

function FieldEditor({
  w,
  line,
  field,
  t,
  label,
  value,
}: {
  w: Workshop
  line: number
  field: Field
  t: Translate
  label: string
  value: string
}) {
  const root = useRef<HTMLSpanElement>(null)
  const picker = useRef<HTMLSelectElement>(null)
  const [draft, setDraft] = useState(value)
  useEffect(() => {
    // A tap or click already chose this fragment; open the list straight away.
    try {
      picker.current?.showPicker()
    } catch {
      // Without transient activation the focused select stays closed.
    }
  }, [])
  const finish = (from: Element) => {
    const scene = from.closest('.dd')
    w.close()
    // Return focus to the fragment that opened the editor.
    requestAnimationFrame(() =>
      scene
        ?.querySelector<HTMLElement>(
          '[data-field="' + line + '-' + field + '"]',
        )
        ?.focus(),
    )
  }
  const keys = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === 'Escape' || e.key === 'Enter') {
      e.preventDefault()
      finish(e.currentTarget)
    }
  }
  if (field !== 2)
    return (
      <select
        ref={picker}
        autoFocus
        className="dd-field"
        aria-label={label}
        value={value}
        onKeyDown={keys}
        onBlur={() => w.close()}
        onChange={(e) => {
          w.update(line, field, e.target.value)
          finish(e.currentTarget)
        }}
      >
        {(field === 0 ? operations : letters).map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    )
  const commit = (next: string) => {
    setDraft(next)
    if (/^[+-]?\d+$/.test(next)) w.update(line, 2, next)
  }
  const bump = (by: number) => commit(String((Number(draft) || 0) + by))
  return (
    <span
      ref={root}
      className="dd-number-editor"
      onBlur={(e) => {
        if (!root.current?.contains(e.relatedTarget)) w.close()
      }}
    >
      <button type="button" aria-label={t('oneLess')} onClick={() => bump(-1)}>
        −
      </button>
      <input
        autoFocus
        className="dd-field"
        aria-label={label}
        inputMode="numeric"
        size={3}
        value={draft}
        onFocus={(e) => e.target.select()}
        onKeyDown={keys}
        onChange={(e) => commit(e.target.value)}
      />
      <button type="button" aria-label={t('oneMore')} onClick={() => bump(1)}>
        +
      </button>
      <button
        type="button"
        className="dd-confirm"
        onClick={(e) => finish(e.currentTarget)}
      >
        {t('confirm')}
      </button>
    </span>
  )
}
