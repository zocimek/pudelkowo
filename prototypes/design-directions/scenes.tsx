import type { StoryContext, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import type { Locale } from '../../src/locales'
import { inventory } from '../../.storybook/inventory'
import { scan } from '../../stories/fixtures/checkpoint'
import { copy } from './copy'
import { Home } from './Home'
import { Roles } from './Roles'
import { Workshop, type Direction } from './Workshop'

export const viewports = {
  phone320: {
    name: 'Telefon 320',
    styles: { width: '320px', height: '640px' },
    type: 'mobile',
  },
  phone390: {
    name: 'Telefon 390',
    styles: { width: '390px', height: '844px' },
    type: 'mobile',
  },
  desktop: {
    name: 'Desktop 1440',
    styles: { width: '1440px', height: '900px' },
    type: 'desktop',
  },
} as const

type Id = keyof typeof inventory
const language = (context: Pick<StoryContext, 'globals'>): Locale =>
  context.globals.locale === 'pl' ? 'pl' : 'en'

// The same four scenes for each direction, with the same checks.
export function scenes(direction: Direction, prefix: string) {
  const id = (name: string) => (prefix + '--' + name) as Id
  const home = (check: boolean): StoryObj => ({
    render: (_, context) => (
      <Home
        key={context.globals.locale}
        direction={direction}
        locale={language(context)}
        workshop={
          'iframe.html?id=' +
          id('workshop-editing') +
          '&viewMode=story&globals=locale:' +
          language(context)
        }
      />
    ),
    parameters: { checkpoints: inventory[id(check ? 'home-step' : 'home')] },
    play: async (context) => {
      await scan(context, 'initial')
      if (!check) return
      const t = copy(language(context))
      const canvas = within(context.canvasElement)
      await userEvent.click(canvas.getByRole('button', { name: t('homeStep') }))
      await expect(canvas.getByRole('status')).toHaveTextContent('A: 2 → 3')
      await waitFor(() =>
        expect(
          canvas.getByRole('link', { name: t('openWorkshop') }),
        ).toHaveFocus(),
      )
      await scan(context, 'stepped')
    },
  })
  const workshop = (
    story: string,
    steps: number,
    check?: (context: StoryContext) => Promise<void>,
  ): StoryObj => ({
    render: (_, context) => (
      <Workshop
        key={context.globals.locale}
        direction={direction}
        locale={language(context)}
        steps={steps}
      />
    ),
    parameters: { checkpoints: inventory[id(story)] },
    play: async (context) => {
      await scan(context, 'initial')
      await check?.(context)
    },
  })
  const keyboard = async (context: StoryContext) => {
    const t = copy(language(context))
    const canvas = within(context.canvasElement)
    // Keyboard: open the number on line 2, type 5, confirm with Enter.
    canvas
      .getByRole('button', { name: t('numberField', { n: 2 }) + ': 7' })
      .focus()
    await userEvent.keyboard('{Enter}')
    const field = await canvas.findByRole('textbox', {
      name: t('numberField', { n: 2 }),
    })
    await userEvent.clear(field)
    await userEvent.type(field, '5{Enter}')
    await waitFor(() =>
      expect(
        canvas.getByRole('button', {
          name: t('numberField', { n: 2 }) + ': 5',
        }),
      ).toHaveFocus(),
    )
    // Step from the keyboard: B is set to 2, then increased by 5.
    canvas.getByRole('button', { name: t('step') }).focus()
    await userEvent.keyboard('{Enter}{Enter}')
    await expect(canvas.getByRole('status')).toHaveTextContent('B: 2 → 7')
    // Pointer: replace Zwiększ with Zmniejsz in place.
    await userEvent.click(
      canvas.getByRole('button', {
        name: t('opField', { n: 2 }) + ': Zwiększ',
      }),
    )
    await userEvent.selectOptions(
      canvas.getByRole('combobox', { name: t('opField', { n: 2 }) }),
      'Zmniejsz',
    )
    await expect(
      canvas.getByRole('button', {
        name: t('opField', { n: 2 }) + ': Zmniejsz',
      }),
    ).toBeInTheDocument()
    await expect(
      canvas.getByRole('button', { name: t('remove', { n: 2 }) }),
    ).toBeVisible()
    await scan(context, 'edited')
  }
  const printing = async (context: StoryContext) => {
    const t = copy(language(context))
    const canvas = within(context.canvasElement)
    await expect(canvas.getByRole('status')).toHaveTextContent('B: 2 → 9')
    await expect(context.canvasElement.querySelector('pre')).toBeNull()
    await userEvent.click(canvas.getByRole('button', { name: t('step') }))
    await expect(context.canvasElement.querySelector('pre')).toHaveTextContent(
      '9',
    )
    await expect(canvas.getByRole('status')).toHaveTextContent(
      t('printed', { v: 9 }),
    )
    await scan(context, 'printed')
  }
  const palette: StoryObj = {
    render: (_, context) => (
      <Roles
        key={context.globals.locale}
        direction={direction}
        locale={language(context)}
      />
    ),
    parameters: { checkpoints: inventory[id('palette')] },
    play: async (context) => {
      await scan(context, 'initial')
    },
  }
  return {
    home: home(false),
    editing: workshop('workshop-editing', 0),
    afterStep: workshop('workshop-after-step', 2),
    palette,
    homeStep: home(true),
    keyboard: workshop('workshop-keyboard', 0, keyboard),
    printed: workshop('workshop-printed', 2, printing),
  }
}
