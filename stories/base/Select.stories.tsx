import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'
import { Select, type SelectProps } from '../../src/components/base/Select'
import { designCopy } from '../../src/locales/design'
import { inventory } from '../../.storybook/inventory'
import { scan } from '../fixtures/checkpoint'
import { SelectExample } from '../fixtures/controls'
const argTypes = {
  label: { control: 'text' },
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
      { label: 'Zwiększ', value: 'increment' },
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
          key={JSON.stringify([args.value, locale])}
          args={{
            ...args,
            label: args.label === 'Instruction' ? copy.instruction : args.label,
            options: args.options.map((option) =>
              option.label === designCopy.en.longOption
                ? { ...option, label: copy.longOption }
                : option,
            ),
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
    await userEvent.selectOptions(select, 'read')
    await expect(select).toHaveValue('read')
    await expect(context.args.onChange).toHaveBeenLastCalledWith('read')
    await scan(context, 'selected')
  },
}
export const LongOption: StoryObj<typeof meta> = {
  args: { value: 'read' },
  parameters: { checkpoints: inventory['base-select--long-option'] },
  play: async (context) => {
    const { canvasElement } = context
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('combobox')).toHaveValue('read')
    await scan(context, 'initial')
  },
}
