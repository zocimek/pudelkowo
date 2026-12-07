import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  InstructionRow,
  type InstructionRowProps,
} from '../../src/components/product/InstructionRow'
import { inventory } from '../../.storybook/inventory'
import { scan } from '../fixtures/checkpoint'
import { designCopy } from '../../src/locales/design'
import { fn } from 'storybook/test'
import { row, sentence } from '../laboratory/fixtures'
import { RowFields } from '../fixtures/lab'
const argTypes = {
  line: { control: 'number' },
  locale: { control: false },
  executed: { control: 'boolean' },
  next: { control: 'boolean' },
  children: { control: 'text' },
  onRemove: { control: false },
  removeLabel: { control: 'text' },
  lineControl: { control: false },
  moveControls: { control: false },
  notice: { control: false },
} as const satisfies Required<
  Pick<
    NonNullable<Meta<InstructionRowProps>['argTypes']>,
    keyof InstructionRowProps
  >
>
const meta = {
  title: 'Product/InstructionRow',
  component: InstructionRow,
  argTypes,
  args: {
    line: 1,
    locale: 'en',
    executed: false,
    next: false,
    children: '',
    onRemove: fn(),
  },
  render: (args: InstructionRowProps, { globals }) => {
    const locale = globals.locale === 'pl' ? 'pl' : 'en'
    const selfJump = { ...row('jump', 'loop'), yes: 'loop' }
    return !args.onRemove ? (
      <ol>
        <InstructionRow
          line={args.line}
          locale={locale}
          executed={args.executed}
          next={args.next}
        >
          {args.children || sentence(selfJump, [selfJump], locale)}
        </InstructionRow>
      </ol>
    ) : (
      <div data-assembly-editor="">
        <p>{designCopy[locale].synthetic}</p>
        <InstructionRow
          line={args.line}
          locale={locale}
          executed={args.executed}
          next={args.next}
          onRemove={args.onRemove}
        >
          {args.children || (
            <RowFields locale={locale} initial="condition" line={args.line} />
          )}
        </InstructionRow>
      </div>
    )
  },
} satisfies Meta<typeof InstructionRow>
export default meta
export const Playground: StoryObj<typeof meta> = {
  args: {},
  parameters: { checkpoints: inventory['product-instructionrow--playground'] },
  play: async (context) => {
    await scan(context, 'initial')
  },
}
export const Executed: StoryObj<typeof meta> = {
  args: { executed: true },
  parameters: { checkpoints: inventory['product-instructionrow--executed'] },
  play: async (context) => {
    await scan(context, 'initial')
  },
}
export const Next: StoryObj<typeof meta> = {
  args: { next: true },
  parameters: { checkpoints: inventory['product-instructionrow--next'] },
  play: async (context) => {
    await scan(context, 'initial')
  },
}
export const SelfLoop: StoryObj<typeof meta> = {
  args: {
    executed: true,
    next: true,
    onRemove: undefined,
  },
  parameters: { checkpoints: inventory['product-instructionrow--self-loop'] },
  play: async (context) => {
    await scan(context, 'initial')
  },
}
