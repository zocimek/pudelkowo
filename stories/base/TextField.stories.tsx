import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'
import {
  TextField,
  type TextFieldProps,
} from '../../src/components/base/TextField'
import { designCopy } from '../../src/locales/design'
import { inventory } from '../../.storybook/inventory'
import { scan } from '../fixtures/checkpoint'
import { FieldExample } from '../fixtures/controls'
const argTypes = {
  sizing: { control: 'select', options: ['standard', 'content'] },
  density: { control: 'select', options: ['standard', 'compact'] },
  label: { control: 'text' },
  name: { control: 'text' },
  placeholder: { control: 'text' },
  value: { control: 'text' },
  hint: { control: 'text' },
  error: { control: 'text' },
  type: { control: 'select', options: ['text', 'email', 'password'] },
  inputMode: {
    control: 'select',
    options: ['text', 'numeric', 'decimal', 'email'],
  },
  required: { control: 'boolean' },
  autoComplete: { control: 'text' },
  onChange: { control: false },
} as const satisfies Required<
  Pick<NonNullable<Meta<TextFieldProps>['argTypes']>, keyof TextFieldProps>
>
const meta = {
  title: 'Base/TextField',
  component: TextField,
  argTypes,
  args: { label: 'Starting input', value: '3', onChange: fn() },
  render: (args, { globals }) => {
    const locale = globals.locale === 'pl' ? 'pl' : 'en'
    const copy = designCopy[locale]
    return (
      <div>
        <p>{copy.synthetic}</p>
        <FieldExample
          key={JSON.stringify([args.value, args.error, locale])}
          args={{
            ...args,
            label: args.label === 'Starting input' ? copy.input : args.label,
          }}
          locale={locale}
        />
      </div>
    )
  },
} satisfies Meta<typeof TextField>
export default meta
export const Playground: StoryObj<typeof meta> = {
  parameters: { checkpoints: inventory['base-textfield--playground'] },
  play: async (context) => {
    const { canvasElement } = context
    const canvas = within(canvasElement)
    const input = canvas.getByRole('textbox')
    await scan(context, 'initial')
    await userEvent.tab()
    await expect(input).toHaveFocus()
    await userEvent.clear(input)
    await expect(input).toBeInvalid()
    await expect(input).toHaveAccessibleDescription(
      canvas.getByRole('alert').textContent!,
    )
    await scan(context, 'invalid')
    await userEvent.type(input, 'abc')
    await expect(input).toBeInvalid()
    await userEvent.clear(input)
    await userEvent.type(input, '7')
    await expect(input).toHaveValue('7')
    await expect(context.args.onChange).toHaveBeenLastCalledWith('7')
    await expect(input).toHaveFocus()
    await expect(input).toBeValid()
    await scan(context, 'recovered')
  },
}
export const Empty: StoryObj<typeof meta> = {
  args: { value: '' },
  parameters: { checkpoints: inventory['base-textfield--empty'] },
  play: async (context) => {
    const { canvasElement } = context
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('textbox')).toHaveValue('')
    await scan(context, 'initial')
  },
}
