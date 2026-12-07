import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent } from 'storybook/test'
import {
  Disclosure,
  type DisclosureProps,
} from '../../src/components/base/Disclosure'
import { designCopy } from '../../src/locales/design'
import { inventory } from '../../.storybook/inventory'
import { scan } from '../fixtures/checkpoint'

const argTypes = {
  label: { control: 'text' },
  initialOpen: { control: 'boolean' },
  children: { control: 'text' },
} as const satisfies Required<
  Pick<NonNullable<Meta<DisclosureProps>['argTypes']>, keyof DisclosureProps>
>
const meta = {
  title: 'Base/Disclosure',
  component: Disclosure,
  argTypes,
  args: { label: 'Show hint', children: 'Read the first number.' },
  render: (args, { globals }) => {
    const locale = globals.locale === 'pl' ? 'pl' : 'en'
    const copy = designCopy[locale]
    return (
      <div>
        <p>{copy.synthetic}</p>
        <Disclosure
          initialOpen={args.initialOpen}
          label={args.label === 'Show hint' ? copy.hint : args.label}
        >
          {args.children === designCopy.en.clue ? copy.clue : args.children}
        </Disclosure>
      </div>
    )
  },
} satisfies Meta<typeof Disclosure>
export default meta
export const Playground: StoryObj<typeof meta> = {
  parameters: { checkpoints: inventory['base-disclosure--playground'] },
  play: async (context) => {
    const { canvasElement } = context
    const summary = canvasElement.querySelector('summary')!
    await scan(context, 'initial')
    await userEvent.tab()
    await expect(summary).toHaveFocus()
    await userEvent.click(summary)
    await expect(summary.parentElement).toHaveAttribute('open')
    await scan(context, 'opened')
    await userEvent.click(summary)
    await expect(summary.parentElement).not.toHaveAttribute('open')
    await expect(summary).toHaveFocus()
    await scan(context, 'reclosed')
  },
}

export const Closed: StoryObj<typeof meta> = {
  parameters: { checkpoints: inventory['base-disclosure--closed'] },
  play: async (context) => {
    await scan(context, 'initial')
  },
}
