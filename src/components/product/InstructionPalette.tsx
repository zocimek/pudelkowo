import { GripVertical, Plus, type LucideIcon } from 'lucide-react'
import type { Locale } from '../../locales'
import { useDraggable } from '@dnd-kit/react'

export type InstructionChoice<T extends string> = {
  value: T
  label: string
  family: 'input' | 'output' | 'arithmetic' | 'flow'
  icon: LucideIcon
}

function PaletteAction<T extends string>({
  choice,
  onAdd,
}: {
  choice: InstructionChoice<T>
  onAdd: (value: T) => void
}) {
  const { value, label, family, icon: Icon } = choice
  const drag = useDraggable({
    id: 'palette:' + value,
    data: { kind: 'palette', value, label },
  })
  return (
    <button
      type="button"
      ref={drag.ref}
      data-family={family}
      data-instruction={value}
      onClick={() => onAdd(value)}
    >
      <Icon aria-hidden="true" />
      <span>{label}</span>
      <span data-palette-grip="" aria-hidden="true">
        <Plus />
        <GripVertical />
      </span>
    </button>
  )
}
export function InstructionPalette<T extends string>({
  locale,
  title,
  groups,
  onAdd,
}: {
  locale: Locale
  title: string
  groups: readonly { label: string; choices: readonly InstructionChoice<T>[] }[]
  onAdd: (value: T) => void
}) {
  return (
    <aside lang={locale} data-instruction-palette="">
      <h2>{title}</h2>
      {groups.map(({ label, choices }) => (
        <div key={choices[0]?.value ?? label} data-palette-group="">
          <h3>{label}</h3>
          {choices.map((choice) => (
            <PaletteAction key={choice.value} choice={choice} onAdd={onAdd} />
          ))}
        </div>
      ))}
    </aside>
  )
}
