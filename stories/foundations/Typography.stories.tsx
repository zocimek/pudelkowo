import type { Meta, StoryObj } from '@storybook/react-vite'
import { inventory } from '../../.storybook/inventory'
import { scan } from '../fixtures/checkpoint'
import { TypeSample } from '../fixtures/FoundationSamples'

const meta = {
  title: 'Foundations/Typography',
  parameters: { checkpoints: inventory['foundations-typography--specimen'] },
  render: (_, { globals }) => (
    <TypeSample locale={globals.locale === 'pl' ? 'pl' : 'en'} />
  ),
} satisfies Meta
export default meta
export const Specimen: StoryObj<typeof meta> = {
  play: async (context) => {
    await scan(context, 'initial')
  },
}
