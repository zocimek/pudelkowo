import { ArrowDown, ArrowUp, GripVertical, Plus, X } from 'lucide-react'
import { useId, useRef } from 'react'
import type { Locale } from '../../src/locales'
import { letters } from '../../src/components/product/step'
import { labText } from './copy'
import {
  destination,
  operations,
  rowProblem,
  type Op,
  type Row,
} from './fixtures'

export function Palette({
  locale,
  onAdd,
}: {
  locale: Locale
  onAdd: (op: Op) => void
}) {
  const t = labText[locale]
  const group = (title: string, ops: Op[]) => (
    <div key={title}>
      <h3>{title}</h3>
      {ops.map((op) => (
        <button type="button" key={op} onClick={() => onAdd(op)}>
          <Plus aria-hidden="true" />
          <span lang="pl">{operations[op]}</span>
        </button>
      ))}
    </div>
  )
  return (
    <aside data-labor-anatomy="palette">
      <h2>{t.add}</h2>
      {group(t.data, ['read', 'print', 'text', 'newline'])}
      {group(t.calc, ['set', 'add', 'subtract'])}
      {group(t.flow, ['jump', 'condition'])}
    </aside>
  )
}

type EditorProps = {
  rows: Row[]
  selected: string | undefined
  locale: Locale
  onSelect: (id: string) => void
  onChange: (rows: Row[], selected: string | undefined, focus?: boolean) => void
}
export function Editor({
  rows,
  selected,
  locale,
  onSelect,
  onChange,
}: EditorProps) {
  const t = labText[locale]
  const dragged = useRef<string | null>(null)
  const uid = useId()
  function move(id: string, at: number) {
    const from = rows.findIndex((r) => r.id === id)
    if (from < 0 || at < 0 || at >= rows.length || at === from) return
    const copy = [...rows]
    copy.splice(at, 0, ...copy.splice(from, 1))
    onChange(copy, id, true)
  }
  return (
    <ol data-assembly-editor="" data-labor-program="">
      {rows.map((r, index) => {
        const number = String(index + 1).padStart(2, '0')
        const line = t.line + ' ' + number
        const issue = rowProblem(r, rows, locale)
        const problemId = uid + r.id
        const label = (name: string) => name + ' · ' + line
        const update = (patch: Partial<Row>) =>
          onChange(
            rows.map((current) =>
              current.id === r.id ? { ...current, ...patch } : current,
            ),
            r.id,
          )
        const target = (key: 'yes' | 'no') => {
          const missing =
            r[key] !== 'end' && !rows.some((item) => item.id === r[key])
          return (
            <select
              aria-invalid={missing}
              aria-describedby={missing ? problemId : undefined}
              aria-label={label(
                key === 'no' ? t.no : r.op === 'jump' ? t.target : t.yes,
              )}
              value={r[key]}
              onChange={(e) => update({ [key]: e.target.value })}
            >
              {missing && (
                <option lang={locale} value={r[key]}>
                  {t.missing}
                </option>
              )}
              {rows.map((item) => (
                <option key={item.id} value={item.id}>
                  {destination(item.id, rows)}
                </option>
              ))}
              <option lang="pl" value="end">
                {destination('end', rows)}
              </option>
            </select>
          )
        }
        return (
          <li
            key={r.id}
            data-selected={r.id === selected}
            data-op={r.op}
            onDragOver={(e) => {
              if (dragged.current) e.preventDefault()
            }}
            onDrop={(e) => {
              e.preventDefault()
              if (dragged.current) move(dragged.current, index)
              dragged.current = null
            }}
          >
            <button
              type="button"
              data-row-selector={r.id}
              aria-label={line}
              aria-pressed={r.id === selected}
              onClick={() => onSelect(r.id)}
            >
              {number}
            </button>
            <span data-row-tools="">
              <span
                draggable="true"
                data-row-grip=""
                title={label(t.grip)}
                onDragStart={(e) => {
                  dragged.current = r.id
                  e.dataTransfer.setData('text/plain', r.id)
                }}
                onDragEnd={() => {
                  dragged.current = null
                }}
              >
                <GripVertical aria-hidden="true" />
              </span>
              <button
                type="button"
                aria-label={label(t.up)}
                disabled={!index}
                onClick={() => move(r.id, index - 1)}
              >
                <ArrowUp aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={label(t.down)}
                disabled={index === rows.length - 1}
                onClick={() => move(r.id, index + 1)}
              >
                <ArrowDown aria-hidden="true" />
              </button>
            </span>
            <span data-row-sentence="">
              <select
                data-row-opcode=""
                value={r.op}
                aria-label={label(t.code)}
                onChange={(e) => update({ op: e.target.value as Op })}
              >
                {Object.entries(operations).map(([op, name]) => (
                  <option lang="pl" key={op} value={op}>
                    {name}
                  </option>
                ))}
              </select>
              {[
                'read',
                'set',
                'add',
                'subtract',
                'print',
                'condition',
              ].includes(r.op) && (
                <select
                  aria-label={label(t.box)}
                  value={r.box}
                  onChange={(e) => update({ box: e.target.value })}
                >
                  {letters.map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
              )}
              {r.op === 'condition' && (
                <select
                  aria-label={label(t.compare)}
                  value={r.compare}
                  onChange={(e) => update({ compare: e.target.value })}
                >
                  {['=', '≠', '<', '>', '≤', '≥'].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              )}
              {['add', 'subtract', 'set', 'condition'].includes(r.op) && (
                <>
                  {r.op !== 'condition' && (
                    <span lang="pl">{r.op === 'set' ? 'na' : 'o'}</span>
                  )}
                  <input
                    data-operand=""
                    aria-label={label(t.source)}
                    value={r.source}
                    aria-invalid={issue === t.fix}
                    aria-describedby={issue === t.fix ? problemId : undefined}
                    onChange={(e) => update({ source: e.target.value })}
                  />
                </>
              )}
              {r.op === 'text' && (
                <input
                  aria-label={label(t.text)}
                  value={r.text}
                  onChange={(e) => update({ text: e.target.value })}
                />
              )}
              {r.op === 'jump' && target('yes')}
              {r.op === 'condition' && (
                <>
                  <span lang="pl">skocz do</span> {target('yes')}{' '}
                  <span lang="pl">inaczej skocz do</span> {target('no')}
                </>
              )}
            </span>
            <button
              data-row-remove=""
              type="button"
              aria-label={label(t.remove)}
              onClick={() => {
                const next = rows.filter((item) => item.id !== r.id)
                onChange(next, next[Math.min(index, next.length - 1)]?.id, true)
              }}
            >
              <X aria-hidden="true" />
            </button>
            {issue && (
              <span id={problemId} lang={locale} data-field-error="">
                {line} · {issue}
              </span>
            )}
          </li>
        )
      })}
    </ol>
  )
}
