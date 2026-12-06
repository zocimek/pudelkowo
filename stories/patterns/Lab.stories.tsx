import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within, userEvent } from 'storybook/test'
import { labCopy } from '../../src/locales/lab'
import { LabExample } from '../fixtures/journeys'
import { inventory } from '../../.storybook/inventory'
import { scan } from '../fixtures/checkpoint'
const meta = { title: 'Patterns/Lab' } satisfies Meta
export default meta
export const Ready: StoryObj<typeof meta> = {
  render: (_, context) => (
    <LabExample
      key={context.globals.locale}
      language={context.globals.locale === 'pl' ? 'pl' : 'en'}
      initial={0}
      inputValue="3"
    />
  ),
  parameters: { checkpoints: inventory['patterns-lab--ready'] },
  play: async (context) => {
    await scan(context, 'initial')
  },
}
export const FirstStep: StoryObj<typeof meta> = {
  render: (_, context) => (
    <LabExample
      key={context.globals.locale}
      language={context.globals.locale === 'pl' ? 'pl' : 'en'}
      initial={0}
      inputValue="3"
    />
  ),
  parameters: { checkpoints: inventory['patterns-lab--first-step'] },
  play: async (context) => {
    const canvas = within(context.canvasElement)
    const copy = labCopy[context.globals.locale === 'pl' ? 'pl' : 'en']
    await scan(context, 'initial')
    await userEvent.click(canvas.getByRole('button', { name: copy.step }))
    await expect(canvas.getByRole('status')).toHaveTextContent('A 0 → 3')
    await scan(context, 'stepped')
  },
}
export const Jump: StoryObj<typeof meta> = {
  render: (_, context) => (
    <LabExample
      key={context.globals.locale}
      language={context.globals.locale === 'pl' ? 'pl' : 'en'}
      initial={2}
      inputValue="3"
    />
  ),
  parameters: { checkpoints: inventory['patterns-lab--jump'] },
  play: async (context) => {
    const canvas = within(context.canvasElement)
    const copy = labCopy[context.globals.locale === 'pl' ? 'pl' : 'en']
    await scan(context, 'initial')
    await userEvent.click(canvas.getByRole('button', { name: copy.step }))
    await expect(canvas.getByRole('status')).toHaveTextContent(
      copy.yes + ' → ' + copy.line + ' 2',
    )
    await scan(context, 'jumped')
  },
}
export const EmptyInput: StoryObj<typeof meta> = {
  render: (_, context) => (
    <LabExample
      key={context.globals.locale}
      language={context.globals.locale === 'pl' ? 'pl' : 'en'}
      initial={0}
      inputValue=""
    />
  ),
  parameters: { checkpoints: inventory['patterns-lab--empty-input'] },
  play: async (context) => {
    const canvas = within(context.canvasElement)
    const copy = labCopy[context.globals.locale === 'pl' ? 'pl' : 'en']
    await scan(context, 'initial')
    await userEvent.click(canvas.getByRole('button', { name: copy.step }))
    await expect(canvas.getByRole('alert')).toHaveTextContent(copy.invalid)
    await scan(context, 'invalid')
    await userEvent.type(
      canvas.getByRole('textbox', { name: copy.starting }),
      '3',
    )
    await scan(context, 'corrected')
    await userEvent.click(canvas.getByRole('button', { name: copy.step }))
    await expect(canvas.getByRole('status')).toHaveTextContent('A 0 → 3')
    await scan(context, 'recovered')
  },
}
