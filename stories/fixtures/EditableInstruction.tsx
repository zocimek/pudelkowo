import {
  ArrowDownToLine,
  ArrowUpFromLine,
  CornerDownLeft,
  Equal,
  GitBranch,
  MessageSquare,
  Minus,
  MoveUpRight,
  Plus,
} from 'lucide-react'
import { labCopy } from '../../src/locales/lab'
import type { Locale } from '../../src/locales'
import { letters } from '../../src/components/product/step'
import type { InstructionChoice } from '../../src/components/product/InstructionPalette'
import {
  InstructionFields,
  type InstructionFieldsProps,
} from '../../src/components/product/InstructionFields'
import { labText } from '../laboratory/copy'
import {
  destination,
  operations,
  rowProblem,
  type Op,
  type Row,
} from '../laboratory/fixtures'

const choices: InstructionChoice<Op>[] = [
  {
    value: 'read',
    label: operations.read,
    family: 'input',
    icon: ArrowDownToLine,
  },
  {
    value: 'print',
    label: operations.print,
    family: 'output',
    icon: ArrowUpFromLine,
  },
  {
    value: 'text',
    label: operations.text,
    family: 'output',
    icon: MessageSquare,
  },
  {
    value: 'newline',
    label: operations.newline,
    family: 'output',
    icon: CornerDownLeft,
  },
  { value: 'set', label: operations.set, family: 'arithmetic', icon: Equal },
  { value: 'add', label: operations.add, family: 'arithmetic', icon: Plus },
  {
    value: 'subtract',
    label: operations.subtract,
    family: 'arithmetic',
    icon: Minus,
  },
  { value: 'jump', label: operations.jump, family: 'flow', icon: MoveUpRight },
  {
    value: 'condition',
    label: operations.condition,
    family: 'flow',
    icon: GitBranch,
  },
]
export function operationGroups(locale: Locale) {
  const t = labText[locale]
  return [
    {
      label: t.data,
      choices: choices.filter(
        (c) => c.family === 'input' || c.family === 'output',
      ),
    },
    {
      label: t.calc,
      choices: choices.filter((c) => c.family === 'arithmetic'),
    },
    { label: t.flow, choices: choices.filter((c) => c.family === 'flow') },
  ]
}

export function EditableInstruction({
  r,
  rows,
  locale,
  index,
  problemId,
  onEdit,
}: {
  r: Row
  rows: Row[]
  locale: Locale
  index: number
  problemId: string
  onEdit: (patch: Partial<Row>) => void
}) {
  const t = labText[locale]
  const line = t.line + ' ' + String(index + 1).padStart(2, '0')
  const label = (field: string) => field + ' · ' + line
  const issue = rowProblem(r, rows, locale)
  function target(key: 'yes' | 'no') {
    const missing = r[key] !== 'end' && !rows.some((item) => item.id === r[key])
    return {
      label: label(key === 'no' ? t.no : r.op === 'jump' ? t.target : t.yes),
      options: [
        ...(missing ? [{ value: r[key], label: t.missing, lang: locale }] : []),
        ...rows.map((item) => ({
          value: item.id,
          label: destination(item.id, rows),
        })),
        { value: 'end', label: destination('end', rows), lang: 'pl' as const },
      ],
      value: r[key],
      invalid: missing,
      'aria-describedby': missing ? problemId : undefined,
      onChange: (value: string) => onEdit({ [key]: value }),
    }
  }
  let operand: InstructionFieldsProps['operand']
  let text: InstructionFieldsProps['text']
  if (['add', 'subtract', 'set', 'condition'].includes(r.op)) {
    operand = {
      locale,
      sourceLabel: label(labCopy[locale].source),
      numberLabel: label(t.source),
      prefix: r.op === 'set' ? 'na' : r.op === 'condition' ? undefined : 'o',
      value: r.source,
      invalid: issue === t.fix,
      describedBy: issue === t.fix ? problemId : undefined,
      onChange: (source) => onEdit({ source }),
    }
  } else if (r.op === 'text') {
    text = {
      label: label(t.text),
      value: r.text,
      onChange: (text) => onEdit({ text }),
    }
  }
  let jumps: InstructionFieldsProps['jumps']
  if (r.op === 'jump') jumps = [{ target: target('yes') }]
  if (r.op === 'condition')
    jumps = [
      { prefix: 'skocz do', target: target('yes') },
      { prefix: 'inaczej skocz do', target: target('no') },
    ]
  const options = (values: readonly string[]) =>
    values.map((value) => ({ value, label: value }))
  return (
    <InstructionFields
      family={choices.find((choice) => choice.value === r.op)!.family}
      instruction={{
        label: label(t.code),
        value: r.op,
        options: operationGroups(locale).flatMap((group) =>
          group.choices.map(({ value, label }) => ({
            value,
            label,
            lang: 'pl' as const,
            group: group.label,
          })),
        ),
        onChange: (value) => onEdit({ op: value as Op }),
      }}
      box={
        ['read', 'set', 'add', 'subtract', 'print', 'condition'].includes(r.op)
          ? {
              label: label(t.box),
              value: r.box,
              options: options(letters),
              onChange: (box) => onEdit({ box }),
            }
          : undefined
      }
      comparison={
        r.op === 'condition'
          ? {
              label: label(t.compare),
              value: r.compare,
              options: options(['=', '≠', '<', '>', '≤', '≥']),
              onChange: (compare) => onEdit({ compare }),
            }
          : undefined
      }
      operand={operand}
      text={text}
      jumps={jumps}
    />
  )
}
