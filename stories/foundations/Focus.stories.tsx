import { verifyAppearance } from '../fixtures/appearance'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'
import { InputSpecimen, type InputProps } from '../fixtures/InputSpecimen'
import { scan } from '../fixtures/checkpoint'
import { inventory } from '../../.storybook/inventory'

const argTypes = {
  label: {
    control: 'text',
    description: 'Optional label. Defaults to the active language.',
  },
  disabled: {
    control: 'boolean',
    table: { defaultValue: { summary: 'false' } },
  },
  onChange: {
    control: false,
    description: 'Receives the native React input change event.',
  },
} as const satisfies Required<
  Pick<NonNullable<Meta<InputProps>['argTypes']>, keyof InputProps>
>

const meta = {
  title: 'Foundations/Focus and motion',
  component: InputSpecimen,
  args: { disabled: false, onChange: fn() },
  argTypes,
  parameters: {
    checkpoints: inventory['foundations-focus-and-motion--playground'],
  },
} satisfies Meta<typeof InputSpecimen>
export default meta
export const Playground: StoryObj<typeof meta> = {
  play: async (context) => {
    const { canvasElement, args } = context
    const input = within(canvasElement).getByRole('textbox')
    await expect(input).toHaveValue('3')
    await scan(context, 'initial')
    await userEvent.click(input)
    await userEvent.clear(input)
    await expect(input).toHaveAccessibleDescription(
      within(canvasElement).getByRole('alert').textContent!,
    )
    await expect(input).toBeInvalid()
    await verifyAppearance(input, within(canvasElement).getByRole('alert'))
    await scan(context, 'invalid')
    await userEvent.type(input, '7')
    await expect(input).toBeValid()
    await expect(input).toHaveFocus()
    await expect(within(canvasElement).queryByRole('alert')).toBeNull()
    await expect(args.onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ target: input, type: 'change' }),
    )
    await expect(input).toHaveValue('7')
    await scan(context, 'recovered')
  },
}
