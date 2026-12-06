import type { Meta, StoryObj } from '@storybook/react-vite'
import { inventory } from '../../.storybook/inventory'
import { scan } from '../fixtures/checkpoint'
import { SurfaceSample } from '../fixtures/FoundationSamples'

const meta = {
  title: 'Foundations/Surfaces and roles',
  parameters: {
    checkpoints: inventory['foundations-surfaces-and-roles--specimen'],
  },
  render: (_, { globals }) => (
    <SurfaceSample locale={globals.locale === 'pl' ? 'pl' : 'en'} />
  ),
} satisfies Meta
export default meta
export const Specimen: StoryObj<typeof meta> = {
  play: async (context) => {
    await scan(context, 'initial')
  },
}
