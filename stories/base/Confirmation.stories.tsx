import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, userEvent, expect } from 'storybook/test'
import { Confirmation } from '../../src/components/base/Confirmation'
import { accountCopy } from '../account/copy'
import { scan } from '../fixtures/checkpoint'
import { inventory } from '../../.storybook/inventory'
import type { Locale } from '../../src/locales'

const meta = {
  title: 'Base/Confirmation',
  component: Confirmation,
} satisfies Meta<typeof Confirmation>
export default meta
function Example({ locale }: { locale: Locale }) {
  const t = accountCopy[locale]
  const [confirmed, setConfirmed] = useState(false)
  return (
    <>
      <Confirmation
        title={t.finishTitle}
        description={t.finishBody}
        action={t.finish}
        cancel={t.cancel}
        onConfirm={() => setConfirmed(true)}
      />
      {confirmed && <p role="status">{t.done}</p>}
    </>
  )
}
export const Finish: StoryObj = {
  render: (_, ctx) => (
    <Example locale={ctx.globals.locale === 'pl' ? 'pl' : 'en'} />
  ),
  parameters: { checkpoints: inventory['base-confirmation--finish'] },
  play: async (ctx) => {
    const canvas = within(ctx.canvasElement)
    await scan(ctx, 'initial')
    const trigger = canvas.getByRole('button')
    await userEvent.click(trigger)
    await expect(canvas.getByRole('alertdialog')).toBeVisible()
    await scan(ctx, 'opened')
    const copy = accountCopy[ctx.globals.locale === 'pl' ? 'pl' : 'en']
    await userEvent.click(
      within(canvas.getByRole('alertdialog')).getByRole('button', {
        name: copy.cancel,
      }),
    )
    await expect(trigger).toHaveFocus()
    await scan(ctx, 'reclosed')
  },
}
