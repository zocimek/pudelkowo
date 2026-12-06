import { expect, within } from 'storybook/test'
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  StepSummary,
  type StepSummaryProps,
} from '../../src/components/product/StepSummary'
import { inventory } from '../../.storybook/inventory'
import { scan } from '../fixtures/checkpoint'
import { designCopy } from '../../src/locales/design'
import { steps, terminal } from '../fixtures/lab'
const argTypes = {
  locale: { control: 'select', options: ['pl', 'en'] },
  observation: { control: 'object' },
} as const satisfies Required<
  Pick<NonNullable<Meta<StepSummaryProps>['argTypes']>, keyof StepSummaryProps>
>
const meta = {
  title: 'Product/StepSummary',
  component: StepSummary,
  argTypes,
  args: { locale: 'en', observation: steps[0]! },
  render: (args: StepSummaryProps) => (
    <div>
      <p>{designCopy[args.locale].synthetic}</p>
      <StepSummary locale={args.locale} observation={args.observation} />
    </div>
  ),
} satisfies Meta<typeof StepSummary>
export default meta
export const Playground: StoryObj<typeof meta> = {
  args: {},
  parameters: { checkpoints: inventory['product-stepsummary--playground'] },
  play: async (context) => {
    await scan(context, 'initial')
  },
}
export const Jump: StoryObj<typeof meta> = {
  args: { observation: steps[2]! },
  parameters: { checkpoints: inventory['product-stepsummary--jump'] },
  play: async (context) => {
    await scan(context, 'initial')
  },
}
export const Terminal: StoryObj<typeof meta> = {
  args: { observation: terminal },
  parameters: { checkpoints: inventory['product-stepsummary--terminal'] },
  play: async (context) => {
    const appended =
      context.args.locale === 'pl' ? 'Dopisano "3"' : 'Appended "3"'
    await expect(
      within(context.canvasElement).getByText(appended, { exact: true }),
    ).toBeVisible()
    await scan(context, 'initial')
  },
}
