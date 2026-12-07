import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  ProgramOutput,
  type ProgramOutputProps,
} from '../../src/components/product/ProgramOutput'
import { inventory } from '../../.storybook/inventory'
import { scan } from '../fixtures/checkpoint'
import { designCopy } from '../../src/locales/design'
import { exactOutput } from '../fixtures/lab'
const argTypes = {
  locale: { control: 'select', options: ['pl', 'en'] },
  value: { control: 'text' },
} as const satisfies Required<
  Pick<
    NonNullable<Meta<ProgramOutputProps>['argTypes']>,
    keyof ProgramOutputProps
  >
>
const meta = {
  title: 'Product/ProgramOutput',
  component: ProgramOutput,
  argTypes,
  args: { locale: 'en', value: exactOutput },
  render: (args: ProgramOutputProps) => (
    <div>
      <p>{designCopy[args.locale].synthetic}</p>
      <ProgramOutput locale={args.locale} value={args.value} />
    </div>
  ),
} satisfies Meta<typeof ProgramOutput>
export default meta
export const Playground: StoryObj<typeof meta> = {
  args: {},
  parameters: { checkpoints: inventory['product-programoutput--playground'] },
  play: async (context) => {
    await scan(context, 'initial')
  },
}
export const Empty: StoryObj<typeof meta> = {
  args: { value: '' },
  parameters: { checkpoints: inventory['product-programoutput--empty'] },
  play: async (context) => {
    await scan(context, 'initial')
  },
}
