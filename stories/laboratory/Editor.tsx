import { Button } from '../../src/components/base/Button'
import { ChevronUp, ChevronDown } from 'lucide-react'
import { useId } from 'react'
import type { Locale } from '../../src/locales'
import { InstructionRow } from '../../src/components/product/InstructionRow'
import { InstructionPalette } from '../../src/components/product/InstructionPalette'
import {
  EditableInstruction,
  operationGroups,
} from '../fixtures/EditableInstruction'
import { labText } from './copy'
import {
  ProgramList,
  ProgramLine,
} from '../../src/components/product/ProgramDrag'
import { rowProblem, sentence, type Op, type Row } from './rowModel'

export function Palette({
  locale,
  onAdd,
}: {
  locale: Locale
  onAdd: (op: Op) => void
}) {
  return (
    <InstructionPalette
      locale={locale}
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
  const uid = useId()
  function move(id: string, at: number) {
    const from = rows.findIndex((r) => r.id === id)
    if (from < 0 || at < 0 || at >= rows.length || at === from) return
    const copy = [...rows]
    copy.splice(at, 0, ...copy.splice(from, 1))
    onChange(copy, id, true)
  }
  return (
    <ProgramList count={rows.length} empty={t.empty}>
      {rows.map((r, index) => {
        const number = String(index + 1).padStart(2, '0')
        const line = t.line + ' ' + number
        const label = (name: string) => name + ' · ' + line
        const issue = rowProblem(r, rows, locale)
        const problemId = uid + r.id
        return (
          <ProgramLine
            key={r.id}
            id={r.id}
            index={index}
            last={index === rows.length - 1}
            label={sentence(r, rows, locale)}
            selected={r.id === selected}
            gripLabel={label(t.grip)}
          >
            {(grip) => (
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
                    {grip}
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
                  onChange(
                    next,
                    next[Math.min(index, next.length - 1)]?.id,
                    true,
                  )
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
                        current.id === r.id
                          ? { ...current, ...patch }
                          : current,
                      ),
                      r.id,
                    )
                  }
                />
              </InstructionRow>
            )}
          </ProgramLine>
        )
      })}
    </ProgramList>
  )
}
