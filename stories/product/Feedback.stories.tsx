import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  Feedback,
  type FeedbackProps,
} from '../../src/components/product/Feedback'
import { labCopy } from '../../src/locales/lab'
import { inventory } from '../../.storybook/inventory'
import { scan } from '../fixtures/checkpoint'
const argTypes = {
  locale: { control: false, description: 'Supplied by the Language toolbar.' },
  state: { control: 'select', options: ['empty', 'success', 'error'] },
  message: { control: 'text' },
  recovery: { control: 'text' },
} as const satisfies Required<
  Pick<NonNullable<Meta<FeedbackProps>['argTypes']>, keyof FeedbackProps>
>
const meta = {
  title: 'Product/Feedback',
  component: Feedback,
  argTypes,
  args: { state: 'empty', message: '' },
  render: (args, { globals }) => {
    const locale = globals.locale === 'pl' ? 'pl' : 'en'
    const c = labCopy[locale]
    return (
      <div>
        <p>{c.runningExample}</p>
        <Feedback
          locale={locale}
          state={args.state}
          message={
            args.message ||
            (args.state === 'success'
              ? c.correct
              : args.state === 'error'
                ? c.wrong
                : c.empty)
          }
          recovery={args.recovery}
        />
      </div>
    )
  },
} satisfies Meta<typeof Feedback>
export default meta
export const Playground: StoryObj<typeof meta> = {
  parameters: { checkpoints: inventory['product-feedback--playground'] },
  play: async (context) => {
    await scan(context, 'initial')
  },
}
export const Success: StoryObj<typeof meta> = {
  args: { state: 'success' },
  parameters: { checkpoints: inventory['product-feedback--success'] },
  play: async (context) => {
    await scan(context, 'initial')
  },
}
export const Error: StoryObj<typeof meta> = {
  args: { state: 'error' },
  parameters: { checkpoints: inventory['product-feedback--error'] },
  play: async (context) => {
    await scan(context, 'invalid')
  },
}
