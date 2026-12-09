import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'
import { Header, type HeaderProps } from '../../src/components/Header'
import { designCopy } from '../../src/locales/design'
import { inventory } from '../../.storybook/inventory'
import { scan } from '../fixtures/checkpoint'
import { HeaderExample } from '../fixtures/controls'
const argTypes = {
  page: {
    control: 'select',
    options: ['playground', 'exercises', 'exercise', 'progress', 'missing'],
  },
  locale: { control: 'select', options: ['pl', 'en'] },
  onLanguageChange: { control: false },
  links: { control: false },
  publicNavigation: { control: 'boolean' },
  profileLabel: { control: 'text' },
  appearanceControl: { control: false },
  languagePending: { control: 'boolean' },
} as const satisfies Required<
  Pick<NonNullable<Meta<HeaderProps>['argTypes']>, keyof HeaderProps>
>
const meta = {
  title: 'Product/Header',
  component: Header,
  argTypes,
  args: { page: 'playground', locale: 'en', onLanguageChange: fn() },
  render: (args, { globals }) => {
    const locale = globals.locale === 'pl' ? 'pl' : 'en'
    const copy = designCopy[locale]
    return (
      <div>
        <p>{copy.synthetic}</p>
        <HeaderExample key={args.locale} args={args} />
      </div>
    )
  },
} satisfies Meta<typeof Header>
export default meta
export const Playground: StoryObj<typeof meta> = {
  parameters: { checkpoints: inventory['product-header--playground'] },
  play: async (context) => {
    const { canvasElement } = context
    const canvas = within(canvasElement)
    await scan(context, 'initial')
    const button = canvas.getByRole('button', { name: 'PL' })
    await userEvent.click(button)
    await expect(button).toHaveAttribute('aria-pressed', 'true')
    await expect(context.args.onLanguageChange).toHaveBeenCalledWith(
      'pl',
      false,
    )
    await scan(context, 'selected')
  },
}
export const ExerciseLocation: StoryObj<typeof meta> = {
  args: { page: 'exercise' },
  parameters: { checkpoints: inventory['product-header--exercise-location'] },
  play: async (context) => {
    const { canvasElement } = context
    await expect(
      canvasElement.querySelector('[aria-current="location"]'),
    ).toHaveAttribute('href', '#/exercises')
    await scan(context, 'initial')
  },
}
