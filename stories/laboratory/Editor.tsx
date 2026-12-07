import { Button } from '../../src/components/base/Button'
import { ChevronUp, ChevronDown, GripVertical } from 'lucide-react'
import { useId, useRef } from 'react'
import type { Locale } from '../../src/locales'
import { InstructionRow } from '../../src/components/product/InstructionRow'
import { InstructionPalette } from '../../src/components/product/InstructionPalette'
import {
  EditableInstruction,
  operationGroups,
} from '../fixtures/EditableInstruction'
import { labText } from './copy'
import { rowProblem, type Op, type Row } from './fixtures'

export function Palette({
  locale,
  onAdd,
}: {
  locale: Locale
  onAdd: (op: Op) => void
}) {
  return (
    <InstructionPalette
      title={labText[locale].add}
      groups={operationGroups(locale)}
      onAdd={onAdd}
    />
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
        const label = (name: string) => name + ' · ' + line
        const issue = rowProblem(r, rows, locale)
        const problemId = uid + r.id
        return (
          <li
            key={r.id}
            data-selected={r.id === selected}
            onDragOver={(e) => {
              if (dragged.current) e.preventDefault()
            }}
            onDrop={(e) => {
              e.preventDefault()
              if (dragged.current) move(dragged.current, index)
              dragged.current = null
            }}
          >
            <InstructionRow
              line={index + 1}
              locale={locale}
              executed={false}
              next={false}
              lineControl={
                <button
                  type="button"
                  data-row-selector={r.id}
                  aria-label={line}
                  aria-pressed={r.id === selected}
                  onClick={() => onSelect(r.id)}
                >
                  {number}
                </button>
              }
              moveControls={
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
                  <span data-move-buttons="">
                    <Button
                      iconOnly
                      density="compact"
                      variant="ghost"
                      label={label(t.up)}
                      disabled={!index}
                      onClick={() => move(r.id, index - 1)}
                      icon={<ChevronUp />}
                    />
                    <Button
                      iconOnly
                      density="compact"
                      variant="ghost"
                      label={label(t.down)}
                      disabled={index === rows.length - 1}
                      onClick={() => move(r.id, index + 1)}
                      icon={<ChevronDown />}
                    />
                  </span>
                </span>
              }
              removeLabel={label(t.remove)}
              onRemove={() => {
                const next = rows.filter((item) => item.id !== r.id)
                onChange(next, next[Math.min(index, next.length - 1)]?.id, true)
              }}
              notice={
                issue && (
                  <span id={problemId} lang={locale} data-field-error="">
                    {line} · {issue}
                  </span>
                )
              }
            >
              <EditableInstruction
                r={r}
                rows={rows}
                locale={locale}
                index={index}
                problemId={problemId}
                onEdit={(patch) =>
                  onChange(
                    rows.map((current) =>
                      current.id === r.id ? { ...current, ...patch } : current,
                    ),
                    r.id,
                  )
                }
              />
            </InstructionRow>
          </li>
        )
      })}
    </ol>
  )
}
