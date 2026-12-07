import type { Meta, StoryObj } from '@storybook/react-vite'
import { inventory } from '../../.storybook/inventory'
import { StoryShell } from '../learning/StoryShell'
import { scan } from '../fixtures/checkpoint'
import {
  ContinuityScene,
  continuityStates,
  type ContinuityState,
} from './ContinuityScene'

const meta = {
  title: 'Screens/Continuity',
  parameters: { layout: 'fullscreen' },
  args: { state: 'drafts' },
  argTypes: { state: { control: 'select', options: continuityStates } },
  render: ({ state }, ctx) => (
    <StoryShell
      locale={ctx.globals.locale === 'pl' ? 'pl' : 'en'}
      section="progress"
      profileLabel={state === 'wrongProfile' ? undefined : 'Mika'}
    >
      {(locale, href) => (
        <ContinuityScene
          href={href}
          key={state}
          locale={locale}
          initial={state}
        />
      )}
    </StoryShell>
  ),
} satisfies Meta<{ state: ContinuityState }>
export default meta
type Story = StoryObj<{ state: ContinuityState }>
export const Drafts: Story = {
  args: { state: 'drafts' },
  parameters: { checkpoints: inventory['screens-continuity--drafts'] },
  play: async (ctx) => {
    await scan(ctx, 'initial')
  },
}
export const VersionConflict: Story = {
  args: { state: 'conflict' },
  parameters: {
    checkpoints: inventory['screens-continuity--version-conflict'],
  },
  play: async (ctx) => {
    await scan(ctx, 'initial')
  },
}
