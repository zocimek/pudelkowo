import type { Meta, StoryObj } from '@storybook/react-vite'
import { inventory } from '../../.storybook/inventory'
import { StoryShell } from '../learning/StoryShell'
import { scan } from '../fixtures/checkpoint'
import { AccountScene, accountStates, type AccountState } from './AccountScene'

const meta = {
  title: 'Screens/Account',
  parameters: { layout: 'fullscreen' },
  args: { state: 'login' },
  argTypes: { state: { control: 'select', options: accountStates } },
  render: ({ state }, ctx) => (
    <StoryShell
      locale={ctx.globals.locale === 'pl' ? 'pl' : 'en'}
      section="account"
    >
      {(locale, href) => (
        <AccountScene href={href} key={state} locale={locale} initial={state} />
      )}
    </StoryShell>
  ),
} satisfies Meta<{ state: AccountState }>
export default meta
type Story = StoryObj<{ state: AccountState }>
export const Access: Story = {
  args: { state: 'login' },
  parameters: { checkpoints: inventory['screens-account--access'] },
  play: async (ctx) => {
    await scan(ctx, 'initial')
  },
}
export const Profiles: Story = {
  args: { state: 'profiles' },
  parameters: { checkpoints: inventory['screens-account--profiles'] },
  play: async (ctx) => {
    await scan(ctx, 'initial')
  },
}
export const Session: Story = {
  args: { state: 'incomplete' },
  parameters: { checkpoints: inventory['screens-account--session'] },
  play: async (ctx) => {
    await scan(ctx, 'initial')
  },
}
