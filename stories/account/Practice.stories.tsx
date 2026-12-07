import type { Meta, StoryObj } from '@storybook/react-vite'
import { inventory } from '../../.storybook/inventory'
import { StoryShell } from '../learning/StoryShell'
import { scan } from '../fixtures/checkpoint'
import {
  PracticeScene,
  practiceStates,
  type PracticeState,
} from './PracticeScene'

const meta = {
  title: 'Screens/Practice',
  parameters: { layout: 'fullscreen' },
  args: { state: 'rules' },
  argTypes: { state: { control: 'select', options: practiceStates } },
  render: ({ state }, ctx) => (
    <StoryShell
      locale={ctx.globals.locale === 'pl' ? 'pl' : 'en'}
      section={ctx.id === 'screens-practice--history' ? 'progress' : 'training'}
    >
      {(locale) => (
        <PracticeScene key={state} locale={locale} initial={state} />
      )}
    </StoryShell>
  ),
} satisfies Meta<{ state: PracticeState }>
export default meta
type Story = StoryObj<{ state: PracticeState }>
export const TimedSet: Story = {
  args: { state: 'rules' },
  parameters: { checkpoints: inventory['screens-practice--timed-set'] },
  play: async (ctx) => {
    await scan(ctx, 'initial')
  },
}
export const History: Story = {
  args: { state: 'history' },
  parameters: { checkpoints: inventory['screens-practice--history'] },
  play: async (ctx) => {
    await scan(ctx, 'initial')
  },
}
