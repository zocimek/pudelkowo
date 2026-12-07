import { Plus, type LucideIcon } from 'lucide-react'

export type InstructionChoice<T extends string> = {
  value: T
  label: string
  family: 'input' | 'output' | 'arithmetic' | 'flow'
  icon: LucideIcon
}
export function InstructionPalette<T extends string>({
  title,
  groups,
  onAdd,
}: {
  title: string
  groups: readonly { label: string; choices: readonly InstructionChoice<T>[] }[]
  onAdd: (value: T) => void
}) {
  return (
    <aside data-labor-anatomy="palette" data-instruction-palette="">
      <h2>{title}</h2>
      {groups.map(({ label, choices }) => (
        <div key={label} data-palette-group="">
          <h3>{label}</h3>
          {choices.map(({ value, label: instruction, family, icon: Icon }) => (
            <button
              type="button"
              key={value}
              data-family={family}
              onClick={() => onAdd(value)}
            >
              <Icon aria-hidden="true" />
              <span lang="pl">{instruction}</span>
              <Plus aria-hidden="true" />
            </button>
          ))}
        </div>
      ))}
    </aside>
  )
}
