import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'
import { Button, type ButtonProps } from '../../src/components/base/Button'
import { StepForward } from 'lucide-react'
import { designCopy } from '../../src/locales/design'
import { inventory } from '../../.storybook/inventory'
import { scan } from '../fixtures/checkpoint'

const argTypes = {
  density: { control: 'select', options: ['standard', 'compact'] },
  label: { control: 'text' },
  'aria-disabled': { control: 'boolean' },
  'aria-describedby': {
    control: false,
    description: 'ID of the visible explanation in the same document.',
  },
  type: { control: 'select', options: ['button', 'submit'] },
  disabled: { control: 'boolean' },
  variant: {
    control: 'select',
    options: ['primary', 'secondary', 'outline', 'ghost', 'destructive'],
  },
  icon: { control: false },
  iconOnly: { control: 'boolean' },
  pressed: { control: 'boolean' },
  lang: { control: 'select', options: ['pl', 'en'] },
  onClick: { control: false },
} as const satisfies Required<
  Pick<NonNullable<Meta<ButtonProps>['argTypes']>, keyof ButtonProps>
>
const meta = {
  title: 'Base/Button',
  component: Button,
  argTypes,
  args: { label: 'Step', type: 'button', disabled: false, onClick: fn() },
  render: (args, { globals }) => {
    const locale = globals.locale === 'pl' ? 'pl' : 'en'
    const copy = designCopy[locale]
    return (
      <div>
        <p>{copy.synthetic}</p>
        <Button
          type={args.type}
          density={args.density}
          variant={args.variant}
          icon={args.iconOnly ? <StepForward /> : args.icon}
          iconOnly={args.iconOnly}
          aria-disabled={args['aria-disabled']}
          disabled={args.disabled}
          pressed={args.pressed}
          lang={args.lang}
          onClick={args.onClick}
          label={args.label === 'Step' ? copy.step : args.label}
        />
      </div>
    )
  },
} satisfies Meta<typeof Button>
export default meta
export const Playground: StoryObj<typeof meta> = {
  parameters: { checkpoints: inventory['base-button--playground'] },
  play: async (context) => {
    const { canvasElement } = context
    const canvas = within(canvasElement)
    const button = canvas.getByRole('button')
    await scan(context, 'initial')
    await userEvent.tab()
    await expect(button).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await expect(context.args.onClick).toHaveBeenCalled()
    await scan(context, 'focused')
  },
}
export const Disabled: StoryObj<typeof meta> = {
  args: { disabled: true },
  parameters: { checkpoints: inventory['base-button--disabled'] },
  play: async (context) => {
    const { canvasElement } = context
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('button')).toBeDisabled()
    await scan(context, 'initial')
  },
}
