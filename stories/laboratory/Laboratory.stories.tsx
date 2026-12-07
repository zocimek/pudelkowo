import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, within } from 'storybook/test'
import { inventory } from '../../.storybook/inventory'
import { scan } from '../fixtures/checkpoint'
import { StoryShell } from '../learning/StoryShell'
import { labText } from './copy'
import { Laboratory, type LaboratoryProps } from './Laboratory'
import { presets, saveStates } from './fixtures'

type Args = Omit<LaboratoryProps, 'locale'> & { profile?: 'guest' | 'mika' }
const meta = {
  title: 'Screens/Laboratory',
  parameters: { layout: 'fullscreen' },
  argTypes: {
    initialView: {
      control: 'select',
      options: ['build', 'execution', 'check'],
    },
    profile: { control: 'select', options: ['guest', 'mika'] },
    preset: { control: 'select', options: presets },
    saveState: { control: 'select', options: saveStates },
  },
  args: {
    initialView: 'build',
    preset: 'repaired',
    saveState: 'memory',
    profile: 'guest',
  },
  render: (args, ctx) => (
    <StoryShell
      section="lab"
      profileLabel={
        args.profile === 'mika' ||
        ['syncing', 'acknowledged', 'conflict', 'reauth'].includes(
          args.saveState,
        )
          ? 'Mika'
          : undefined
      }
      locale={ctx.globals.locale === 'pl' ? 'pl' : 'en'}
    >
      {(locale) => (
        <Laboratory
          key={args.initialView + args.preset + args.saveState + args.profile}
          initialView={args.initialView}
          preset={args.preset}
          saveState={args.saveState}
          locale={locale}
        />
      )}
    </StoryShell>
  ),
} satisfies Meta<Args>
export default meta
type Story = StoryObj<typeof meta>
export const Build: Story = {
  parameters: { checkpoints: inventory['screens-laboratory--build'] },
  play: async (ctx) => {
    await scan(ctx, 'initial')
  },
}
export const Execution: Story = {
  args: { initialView: 'execution' },
  parameters: { checkpoints: inventory['screens-laboratory--execution'] },
  play: async (ctx) => {
    await scan(ctx, 'initial')
  },
}
export const Check: Story = {
  args: { initialView: 'check', preset: 'beforeRepair' },
  parameters: { checkpoints: inventory['screens-laboratory--check'] },
  play: async (ctx) => {
    await scan(ctx, 'initial')
  },
}
export const DraftStatus: Story = {
  args: { saveState: 'conflict' },
  parameters: { checkpoints: inventory['screens-laboratory--draft-status'] },
  play: async (ctx) => {
    await scan(ctx, 'initial')
  },
}
export const RepairWalkthrough: Story = {
  args: { initialView: 'check', preset: 'beforeRepair' },
  parameters: {
    checkpoints: inventory['screens-laboratory--repair-walkthrough'],
  },
  play: async (ctx) => {
    const canvas = within(ctx.canvasElement)
    const t = labText[ctx.globals.locale === 'pl' ? 'pl' : 'en']
    await scan(ctx, 'initial')
    await userEvent.click(
      canvas.getByRole('button', { name: t.replay + ' · 2' }),
    )
    await userEvent.click(canvas.getByRole('button', { name: t.step }))
    await expect(canvas.getByText('A 0 → 2', { exact: false })).toBeVisible()
    await scan(ctx, 'stepped')
    await userEvent.click(canvas.getByRole('button', { name: t.edit }))
    await userEvent.click(canvas.getByRole('button', { name: 'Zwiększ' }))
    await userEvent.click(
      within(canvas.getByRole('navigation', { name: t.lab })).getByRole(
        'button',
        { name: t.results },
      ),
    )
    await expect(canvas.getByText(t.stale)).toBeVisible()
    await expect(
      canvas.getByRole('button', { name: t.replay + ' · 2' }),
    ).toBeDisabled()
    await userEvent.click(canvas.getByRole('button', { name: t.checkNow }))
    await expect(
      canvas.getByRole('heading', { name: t.exampleCase + ' 3 · ' + t.passed }),
    ).toBeVisible()
    await scan(ctx, 'recovered')
  },
}
