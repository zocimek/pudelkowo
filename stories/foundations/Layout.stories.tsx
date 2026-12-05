import type { Meta, StoryObj } from '@storybook/react-vite'
import { inventory } from '../../.storybook/inventory'
import { scan } from '../fixtures/checkpoint'
import { LayoutSample } from '../fixtures/FoundationSamples'

const meta = {
  title: 'Foundations/Layout',
  parameters: { checkpoints: inventory['foundations-layout--specimen'] },
  render: (_, { globals }) => (
    <LayoutSample locale={globals.locale === 'pl' ? 'pl' : 'en'} />
  ),
} satisfies Meta
export default meta
export const Specimen: StoryObj<typeof meta> = {
  play: async (context) => {
    await scan(context, 'initial')
  },
}
