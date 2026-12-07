import { useId, useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'
import { inventory } from '../../.storybook/inventory'
import {
  OperandField,
  type OperandFieldProps,
} from '../../src/components/product/OperandField'
import { labCopy } from '../../src/locales/lab'
import type { Locale } from '../../src/locales'
import { scan } from '../fixtures/checkpoint'
import { ProgramDrag } from '../../src/components/product/ProgramDrag'
import { reorderAtGap } from '../../src/components/product/programOrder'
import { Editor } from '../laboratory/Editor'
import {
  initialRows,
  operandProblem,
  row,
  type Row,
} from '../laboratory/fixtures'

function InteractiveOperand({
  args,
  locale,
}: {
  args: OperandFieldProps
  locale: Locale
}) {
  const [value, setValue] = useState(args.value)
  const copy = labCopy[locale]
  const problemId = useId()
  const problem = operandProblem(value, locale)
  return (
    <div data-assembly-editor="" lang={locale}>
      <h2>{copy.operand}</h2>
      <OperandField
        locale={locale}
        sourceLabel={args.sourceLabel || copy.source}
        numberLabel={args.numberLabel || copy.operand}
        value={value}
        onChange={(next) => {
          setValue(next)
          args.onChange(next)
        }}
        invalid={args.invalid || Boolean(problem)}
        describedBy={args.describedBy ?? (problem ? problemId : undefined)}
      />
      {problem && (
        <p id={problemId} data-field-error="">
          {problem}
        </p>
      )}
    </div>
  )
}

function SampleProgram({
  initial,
  locale,
}: {
  initial: Row[]
  locale: Locale
}) {
  const [rows, setRows] = useState(initial)
  const [selected, setSelected] = useState<string | undefined>(initial[0]?.id)
  return (
    <ProgramDrag
      locale={locale}
      onMove={(id, gap) => {
        const next = reorderAtGap(rows, id, gap)
        if (next !== rows) {
          setRows(next)
          setSelected(id)
        }
        return next !== rows
      }}
    >
      <Editor
        rows={rows}
        locale={locale}
        selected={selected}
        onSelect={setSelected}
        onChange={(updated, id) => {
          setRows(updated)
          setSelected(id)
        }}
      />
    </ProgramDrag>
  )
}

const argTypes = {
  sourceLabel: { control: 'text' },
  numberLabel: { control: 'text' },
  value: { control: 'object' },
  onChange: { control: false },
  locale: { control: false },
  invalid: { control: 'boolean' },
  describedBy: { control: false },
} as const satisfies Required<
  Pick<
    NonNullable<Meta<OperandFieldProps>['argTypes']>,
    keyof OperandFieldProps
  >
>
const meta = {
  title: 'Product/OperandField',
  component: OperandField,
  argTypes,
  args: {
    locale: 'en',
    sourceLabel: '',
    numberLabel: '',
    value: { kind: 'box', value: 'A' },
    onChange: fn(),
  },
  render: (args, { globals }) => (
    <InteractiveOperand
      key={JSON.stringify(args.value)}
      args={args}
      locale={globals.locale === 'pl' ? 'pl' : 'en'}
    />
  ),
} satisfies Meta<typeof OperandField>
export default meta
type Story = StoryObj<typeof meta>
export const Playground: Story = {
  parameters: { checkpoints: inventory['product-operandfield--playground'] },
  play: async (context) => {
    const canvas = within(context.canvasElement)
    const copy = labCopy[context.globals.locale === 'pl' ? 'pl' : 'en']
    await scan(context, 'initial')
    const trigger = canvas.getByRole('combobox')
    await userEvent.click(trigger)
    await scan(context, 'opened')
    await userEvent.click(
      canvas.getByRole('option', { name: copy.enterNumber }),
    )
    const input = canvas.getByRole('textbox')
    await waitFor(() => expect(input).toHaveFocus())
    await expect(input).toHaveValue('')
    await scan(context, 'empty')
    await userEvent.type(input, '-7')
    await expect(input).toHaveValue('-7')
    await scan(context, 'valid')
    await userEvent.click(trigger)
    await userEvent.click(
      canvas.getByRole('option', { name: copy.destination + ' B' }),
    )
    await waitFor(() => expect(trigger).toHaveFocus())
    await expect(trigger).toHaveTextContent('B')
    await scan(context, 'selected')
  },
}
export const NumberDrafts: Story = {
  parameters: {
    checkpoints: inventory['product-operandfield--number-drafts'],
    controls: { disable: true },
  },
  render: (_args, { globals }) => {
    const initial = ['', '-', '4x', '0', '-999999'].map(
      (value, index): Row => ({
        ...row('add', String(index + 1)),
        source: { kind: 'number', value },
      }),
    )
    return (
      <SampleProgram
        initial={initial}
        locale={globals.locale === 'pl' ? 'pl' : 'en'}
      />
    )
  },
  play: async (context) => {
    await expect(
      within(context.canvasElement).getAllByRole('textbox'),
    ).toHaveLength(5)
    await scan(context, 'initial')
  },
}
export const Conditional: Story = {
  parameters: {
    checkpoints: inventory['product-operandfield--conditional'],
    controls: { disable: true },
  },
  render: (_args, { globals }) => (
    <SampleProgram
      initial={initialRows('branchTrue')}
      locale={globals.locale === 'pl' ? 'pl' : 'en'}
    />
  ),
  play: async (context) => {
    await expect(
      within(context.canvasElement).getByRole('textbox'),
    ).toHaveValue('2')
    await scan(context, 'initial')
  },
}
