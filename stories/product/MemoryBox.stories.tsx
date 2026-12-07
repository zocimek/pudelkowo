import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'
import {
  MemoryBox,
  type MemoryBoxProps,
} from '../../src/components/product/MemoryBox'
import { designCopy } from '../../src/locales/design'
import { inventory } from '../../.storybook/inventory'
import { scan } from '../fixtures/checkpoint'

const argTypes = {
  letter: { control: 'select', options: ['A', 'B', 'C', 'D'] },
  value: { control: 'number' },
  previous: { control: 'number' },
  locale: { control: 'select', options: ['pl', 'en'] },
} as const satisfies Required<
  Pick<NonNullable<Meta<MemoryBoxProps>['argTypes']>, keyof MemoryBoxProps>
>
const meta = {
  title: 'Product/MemoryBox',
  component: MemoryBox,
  argTypes,
  args: { letter: 'A', value: -999999, previous: 0, locale: 'en' },
  render: (args) => (
    <div>
      <p>{designCopy[args.locale].synthetic}</p>
      <dl data-memory-grid="">
        <MemoryBox
          letter={args.letter}
          value={args.value}
          previous={args.previous}
          locale={args.locale}
        />
      </dl>
    </div>
  ),
} satisfies Meta<typeof MemoryBox>
export default meta
export const Playground: StoryObj<typeof meta> = {
  parameters: { checkpoints: inventory['product-memorybox--playground'] },
  play: async (context) => {
    await scan(context, 'initial')
  },
}
const observations = [
  { letter: 'A', value: -999999, previous: 0 },
  { letter: 'B', value: 3, previous: 3 },
  { letter: 'C', value: 0 },
  { letter: 'D', value: 12, previous: 11 },
] as const satisfies readonly Omit<MemoryBoxProps, 'locale'>[]
export const Comparison: StoryObj<typeof meta> = {
  parameters: {
    checkpoints: inventory['product-memorybox--comparison'],
    controls: { disable: true },
  },
  render: (_args, { globals }) => {
    const locale = globals.locale === 'pl' ? 'pl' : 'en'
    const copy = designCopy[locale]
    return (
      <main data-memory-comparison="">
        <p>{copy.synthetic}</p>
        <h1>{copy.compare}</h1>
        {(['flat', 'physical'] as const).map((appearance) => (
          <section
            aria-labelledby={appearance}
            data-appearance={appearance}
            key={appearance}
          >
            <h2 id={appearance}>{copy[appearance]}</h2>
            <dl data-memory-grid="">
              {observations.map((box) => (
                <MemoryBox
                  key={box.letter}
                  letter={box.letter}
                  value={box.value}
                  previous={'previous' in box ? box.previous : undefined}
                  locale={locale}
                />
              ))}
            </dl>
          </section>
        ))}
      </main>
    )
  },
  play: async (context) => {
    const canvas = within(context.canvasElement)
    await expect(canvas.getAllByRole('term')).toHaveLength(8)
    await expect(canvas.getAllByText('-999999')).toHaveLength(2)
    await scan(context, 'initial')
  },
}
