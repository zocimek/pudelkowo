import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'
import { Select, type SelectProps } from '../../src/components/base/Select'
import { designCopy } from '../../src/locales/design'
import { inventory } from '../../.storybook/inventory'
import { scan } from '../fixtures/checkpoint'
import { assemblyCopy, type Op } from '../../src/locales/assembly'
import {
  ControlAnatomy as ControlsExample,
  SelectExample,
} from '../fixtures/controls'
const argTypes = {
  focusAfterSelect: { control: false },
  label: { control: 'text' },
  density: { control: 'select', options: ['standard', 'compact'] },
  disabled: { control: 'boolean' },
  invalid: { control: 'boolean' },
  hideLabel: { control: 'boolean' },
  'aria-describedby': { control: false },
  lang: { control: 'select', options: ['pl', 'en'] },
  value: { control: 'text' },
  options: { control: 'object' },
  onChange: { control: false },
} as const satisfies Required<
  Pick<NonNullable<Meta<SelectProps>['argTypes']>, keyof SelectProps>
>
const meta = {
  title: 'Base/Select',
  component: Select,
  argTypes,
  args: {
    label: 'Instruction',
    value: 'increment',
    options: [
      { label: assemblyCopy.en.operations.add, value: 'increment' },
      { label: designCopy.en.longOption, value: 'read' },
    ],
    onChange: fn(),
  },
  render: (args, { globals }) => {
    const locale = globals.locale === 'pl' ? 'pl' : 'en'
    const copy = designCopy[locale]
    return (
      <div>
        <p>{copy.synthetic}</p>
        <SelectExample
          key={args.value}
          args={{
            ...args,
            label: args.label === 'Instruction' ? copy.instruction : args.label,
            lang: locale,
            options: args.options.map((option) => {
              if (option.label === designCopy.en.longOption)
                return { ...option, label: copy.longOption, lang: locale }
              const op =
                option.value === 'increment' ? 'add' : (option.value as Op)
              return option.label === assemblyCopy.en.operations[op]
                ? {
                    ...option,
                    label: assemblyCopy[locale].operations[op],
                    lang: locale,
                  }
                : option
            }),
          }}
        />
      </div>
    )
  },
} satisfies Meta<typeof Select>
export default meta
export const Playground: StoryObj<typeof meta> = {
  parameters: { checkpoints: inventory['base-select--playground'] },
  play: async (context) => {
    const { canvasElement } = context
    const canvas = within(canvasElement)
    const select = canvas.getByRole('combobox')
    await scan(context, 'initial')
    await userEvent.tab()
    await expect(select).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    const list = await canvas.findByRole('listbox')
    await expect(list).toBeVisible()
    await scan(context, 'opened')
    const copy = designCopy[context.globals.locale === 'pl' ? 'pl' : 'en']
    await userEvent.click(
      within(list).getByRole('option', { name: copy.longOption }),
    )
    await expect(select).toHaveTextContent(copy.longOption)
    await expect(select).toHaveFocus()
    await expect(context.args.onChange).toHaveBeenLastCalledWith('read')
    await scan(context, 'selected')
  },
}
export const LongOption: StoryObj<typeof meta> = {
  args: {
    value: 'read',
    options: [
      { value: 'read', label: designCopy.en.longOption },
      ...Object.entries(assemblyCopy.en.operations)
        .filter(([id]) => id !== 'read')
        .map(([value, label]) => ({ value, label })),
    ],
  },
  parameters: { checkpoints: inventory['base-select--long-option'] },
  play: async (context) => {
    const { canvasElement } = context
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('combobox')).toHaveTextContent(
      designCopy[context.globals.locale === 'pl' ? 'pl' : 'en'].longOption,
    )
    await scan(context, 'initial')
  },
}

export const ControlAnatomy: StoryObj<typeof meta> = {
  parameters: { checkpoints: inventory['base-select--control-anatomy'] },
  render: (_, { globals }) => (
    <ControlsExample locale={globals.locale === 'pl' ? 'pl' : 'en'} />
  ),
  play: async (context) => {
    await scan(context, 'initial')
  },
}
