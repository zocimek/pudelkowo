import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within, userEvent } from 'storybook/test'
import { labCopy } from '../../src/locales/lab'
import { LearningExample } from '../fixtures/journeys'
import { inventory } from '../../.storybook/inventory'
import { scan } from '../fixtures/checkpoint'
const meta = { title: 'Patterns/Learning' } satisfies Meta
export default meta
export const Question: StoryObj<typeof meta> = {
  render: (_, context) => (
    <LearningExample
      key={context.globals.locale}
      language={context.globals.locale === 'pl' ? 'pl' : 'en'}
      scenario={false}
      failed={false}
    />
  ),
  parameters: { checkpoints: inventory['patterns-learning--question'] },
  play: async (context) => {
    await scan(context, 'initial')
  },
}
export const Scenario: StoryObj<typeof meta> = {
  render: (_, context) => (
    <LearningExample
      key={context.globals.locale}
      language={context.globals.locale === 'pl' ? 'pl' : 'en'}
      scenario
      failed={false}
    />
  ),
  parameters: { checkpoints: inventory['patterns-learning--scenario'] },
  play: async (context) => {
    const { canvasElement } = context
    await scan(context, 'initial')
    const summary = canvasElement.querySelector(
      '[data-control="disclosure"] summary',
    )!
    await userEvent.click(summary)
    await scan(context, 'opened')
    await userEvent.click(summary)
    await scan(context, 'reclosed')
  },
}
export const Retry: StoryObj<typeof meta> = {
  render: (_, context) => (
    <LearningExample
      key={context.globals.locale}
      language={context.globals.locale === 'pl' ? 'pl' : 'en'}
      scenario
      failed
    />
  ),
  parameters: { checkpoints: inventory['patterns-learning--retry'] },
  play: async (context) => {
    const canvas = within(context.canvasElement)
    const copy = labCopy[context.globals.locale === 'pl' ? 'pl' : 'en']
    await scan(context, 'invalid')
    await userEvent.click(canvas.getByRole('button', { name: copy.retry }))
    const input = canvas.getByRole('textbox')
    await expect(input).toHaveFocus()
    await scan(context, 'empty')
    await userEvent.type(input, '3')
    await userEvent.click(canvas.getByRole('button', { name: copy.check }))
    await expect(canvas.getByRole('status')).toHaveTextContent(copy.correct)
    await scan(context, 'success')
  },
}
