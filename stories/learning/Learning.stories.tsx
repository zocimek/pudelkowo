import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, within } from 'storybook/test'
import { learnerCopy } from '../../src/locales/learner'
import { scan } from '../fixtures/checkpoint'
import { learningCopy } from './copy'
import { LearningScene, type LearningView } from './LearningScenes'
import { StoryShell } from './StoryShell'
import { learningInventory } from './inventory'
import type { LearnerSection } from '../../src/design-system/learner/LearnerShell'

const sections: Record<LearningView, LearnerSection> = {
  home: 'home',
  returning: 'home',
  academy: 'academy',
  lesson: 'academy',
  library: 'library',
  exercise: 'exercise',
  scenario: 'exercise',
  'scenario-member': 'exercise',
  revision: 'exercise',
  unavailable: 'missing',
}
const meta = {
  title: 'Screens/Learning',
  parameters: { layout: 'fullscreen' },
  argTypes: { view: { control: 'select', options: Object.keys(sections) } },
  render: ({ view }, { globals }) => (
    <StoryShell
      section={sections[view]}
      locale={globals.locale === 'pl' ? 'pl' : 'en'}
    >
      {(locale, href) => (
        <LearningScene view={view} locale={locale} href={href} />
      )}
    </StoryShell>
  ),
} satisfies Meta<{ view: LearningView }>
export default meta
type Story = StoryObj<{ view: LearningView }>
function example(view: LearningView): Story {
  return {
    args: { view },
    parameters: { checkpoints: learningInventory[`screens-learning--${view}`] },
    play: async (context) => {
      if (!import.meta.env.VITE_STORY_THEME) return
      await scan(context, 'initial')
    },
  }
}
export const Home: Story = {
  ...example('home'),
  play: async (context) => {
    if (!import.meta.env.VITE_STORY_THEME) return
    await scan(context, 'initial')
    const canvas = within(context.canvasElement),
      t = learnerCopy[context.globals.locale === 'pl' ? 'pl' : 'en']
    await userEvent.click(canvas.getByRole('button', { name: t.step }))
    await expect(canvas.getByText(t.changed)).toBeVisible()
    await scan(context, 'stepped')
    await userEvent.click(canvas.getByRole('button', { name: t.reset }))
  },
}
export const Returning = example('returning')
export const Academy = example('academy')
export const Lesson: Story = {
  ...example('lesson'),
  play: async (context) => {
    if (!import.meta.env.VITE_STORY_THEME) return
    const c = within(context.canvasElement),
      t = learningCopy[context.globals.locale === 'pl' ? 'pl' : 'en']
    await scan(context, 'initial')
    const answer = c.getByRole('textbox', { name: t.yourAnswer })
    await userEvent.type(answer, 'abc{Enter}')
    await expect(c.getByText(t.invalid)).toBeVisible()
    await userEvent.clear(answer)
    await userEvent.type(answer, '12{Enter}')
    await expect(c.getByRole('status')).toHaveTextContent(t.tryPrediction)
    await expect(c.getByText('B = 4')).toBeVisible()
    await scan(context, 'invalid')
    await userEvent.click(c.getByRole('button', { name: t.hint }))
    await userEvent.click(c.getByRole('button', { name: t.hint }))
    await expect(c.getByText(t.secondHint)).toBeVisible()
    await userEvent.clear(answer)
    await userEvent.type(answer, '8')
    await userEvent.click(c.getByRole('button', { name: t.checkShort }))
    await expect(c.getByText('B = 8')).toBeVisible()
    await expect(c.getByRole('link', { name: t.next })).toBeVisible()
    await scan(context, 'success')
  },
}
export const Library: Story = {
  ...example('library'),
  play: async (context) => {
    if (!import.meta.env.VITE_STORY_THEME) return
    const c = within(context.canvasElement),
      t = learningCopy[context.globals.locale === 'pl' ? 'pl' : 'en']
    await scan(context, 'initial')
    const input = c.getByRole('textbox', { name: t.find })
    await userEvent.type(input, 'qqq')
    await expect(c.getByRole('status')).toHaveTextContent(t.none)
    await scan(context, 'empty')
    await userEvent.clear(input)
    const filter = c.getByRole('combobox', { name: t.filter })
    await userEvent.click(filter)
    await userEvent.click(c.getByRole('option', { name: t.scenario }))
    await expect(
      c.getByRole('link', { name: t.scenario + ' ' + t.setup }),
    ).toBeVisible()
    await expect(
      c.queryByRole('link', { name: t.single + ' ' + t.inverse }),
    ).toBeNull()
    await userEvent.click(filter)
    await userEvent.click(c.getByRole('option', { name: t.all }))
    await expect(
      c.getByRole('link', { name: t.single + ' ' + t.inverse }),
    ).toBeVisible()
    await scan(context, 'recovered')
  },
}
export const Exercise = example('exercise')
export const Scenario: Story = {
  ...example('scenario'),
  play: async (context) => {
    if (!import.meta.env.VITE_STORY_THEME) return
    const c = within(context.canvasElement),
      t = learningCopy[context.globals.locale === 'pl' ? 'pl' : 'en']
    await scan(context, 'initial')
    await userEvent.click(c.getByRole('button', { name: t.memberB }))
    await expect(c.getByRole('heading', { name: t.memberB })).toHaveFocus()
    await userEvent.type(c.getByRole('textbox', { name: t.answer }), '4')
    await userEvent.click(c.getByRole('button', { name: t.check }))
    await userEvent.click(c.getByText(t.shared))
    await expect(c.getByText(t.context)).toBeVisible()
    await scan(context, 'opened')
    await userEvent.click(c.getByRole('button', { name: t.returnTo }))
    await userEvent.click(c.getByRole('button', { name: t.memberA }))
    await expect(c.getByRole('textbox')).toHaveValue('')
    await userEvent.click(c.getByRole('button', { name: t.returnTo }))
    await userEvent.click(c.getByRole('button', { name: t.memberB }))
    await expect(c.getByRole('textbox')).toHaveValue('4')
    await userEvent.click(c.getByRole('button', { name: t.returnTo }))
  },
}
export const ScenarioMember = example('scenario-member')
export const Revision: Story = {
  ...example('revision'),
  play: async (context) => {
    if (!import.meta.env.VITE_STORY_THEME) return
    const c = within(context.canvasElement),
      t = learningCopy[context.globals.locale === 'pl' ? 'pl' : 'en']
    await scan(context, 'initial')
    await userEvent.click(c.getByRole('button', { name: t.old }))
    await expect(c.getByRole('heading', { name: t.inverse })).toHaveFocus()
    await expect(c.getByRole('textbox')).toHaveValue('3')
    await scan(context, 'selected')
  },
}
export const Unavailable = example('unavailable')
