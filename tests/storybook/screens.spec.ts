import { expect, test } from '@playwright/test'
import { catalog } from './deployment'

function story(id: string, state?: string) {
  const query = new URLSearchParams({
    id,
    viewMode: 'story',
    globals: 'locale:en;theme:light',
  })
  if (state) query.set('args', 'state:' + state)
  return catalog + 'iframe.html?' + query
}

test('verification allows the mailbox holder to choose a family, create a learner and cancel sign-out', async ({
  page,
}) => {
  await page.goto(story('screens-account--access', 'register'))
  await expect(page.getByLabel('Email address')).toBeVisible()
  await expect(page.getByLabel('Password', { exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Request a link' }).click()
  await page.getByRole('button', { name: 'Open sample link' }).click()
  await page.getByRole('combobox', { name: 'Account type' }).click()
  await page.getByRole('option', { name: 'Family', exact: true }).click()
  await page.getByLabel('New password').fill('sample-only')
  await page
    .getByRole('button', { name: 'Verify email and set a password' })
    .click()
  await expect(page.getByText('Add the first learner profile.')).toBeVisible()
  await page.getByRole('button', { name: 'Create a profile' }).click()
  await page.getByLabel('Profile name').fill('River')
  await page.getByRole('button', { name: 'Create a profile' }).click()
  await page.getByRole('button', { name: 'River' }).click()
  await expect(
    page.getByRole('heading', { name: 'Active profile · River' }),
  ).toBeVisible()
  const out = page.getByRole('button', { name: 'Sign out', exact: true })
  await out.click()
  const dialog = page.getByRole('alertdialog', {
    name: 'Finish on this device?',
  })
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(out).toBeFocused()
  await out.click()
  await dialog.getByRole('button', { name: 'Sign out' }).click()
  await expect(
    page.getByRole('heading', { name: 'Signed out', exact: true }),
  ).toBeFocused()
  await expect(page.getByText('River')).toHaveCount(0)
})

for (const example of [
  {
    storyId: 'screens-account--access',
    state: 'create',
    action: 'Create a profile',
    en: 'Choose another profile name.',
    pl: 'Podaj inną nazwę profilu.',
  },
  {
    storyId: 'screens-continuity--version-conflict',
    state: 'conflict',
    action: 'Choose this version · Device version',
    en: 'You can return to the selected draft.',
    pl: 'Możesz wrócić do wybranego szkicu.',
  },
]) {
  test(
    example.state +
      ' keeps the notice and learner state through language changes',
    async ({ page }) => {
      await page.goto(story(example.storyId, example.state))
      if (example.state === 'create')
        await page.getByLabel('Profile name').fill('Mika')
      await page
        .getByRole('button', { name: example.action, exact: true })
        .click()
      const status = page.getByRole('main').getByRole('status')
      await expect(status).toHaveText(example.en)
      for (const [language, message] of [
        ['PL', example.pl],
        ['EN', example.en],
      ] as const) {
        const previous = await status.elementHandle()
        const languageControl = page.getByRole('button', {
          name: language,
          exact: true,
        })
        await languageControl.click()
        await expect(status).toHaveText(message)
        await expect(languageControl).toBeFocused()
        expect(await previous.evaluate((node) => node.isConnected)).toBe(false)
      }
      const current = await status.elementHandle()
      if (example.state === 'create') {
        await expect(page.getByLabel('Profile name')).toHaveValue('Mika')
        await page.getByRole('button', { name: 'Cancel' }).click()
        await expect(status).toBeEmpty()
        await page.getByRole('button', { name: 'Create a profile' }).click()
        await page.getByRole('button', { name: 'Create a profile' }).click()
      } else {
        await page.getByText('Program draft', { exact: true }).click()
        await expect(page.getByRole('main').locator('pre')).toHaveText(
          'Read into A\nIncrease B by A',
        )
        await page.getByRole('button', { name: 'Recover draft' }).click()
        await expect(status).toBeEmpty()
        await page.getByRole('button', { name: 'Recover draft' }).click()
      }
      await expect(status).toHaveText(example.en)
      expect(await current.evaluate((node) => node.isConnected)).toBe(true)
    },
  )
}

test('incomplete offline exit keeps the warning visible while practicing as a guest', async ({
  page,
}) => {
  await page.goto(story('screens-account--session', 'incomplete'))
  await page.getByText('Learn as a guest', { exact: true }).click()
  await page.getByLabel('Your answer').fill('8')
  await page.getByRole('button', { name: 'Check answer' }).click()
  await expect(page.getByText('Two groups of four make eight.')).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Device sign-out is incomplete' }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Show reconnection' }).click()
  await expect(page.getByRole('heading', { name: 'Signed out' })).toBeVisible()
})

test('chooses a named draft version and transfers only a selected guest draft', async ({
  page,
}) => {
  await page.goto(story('screens-continuity--version-conflict'))
  await page
    .getByRole('button', { name: 'Choose this version · Device version' })
    .click()
  await page
    .locator('details')
    .filter({ has: page.getByText('Program draft', { exact: true }) })
    .locator('summary')
    .click()
  await expect(page.getByRole('main').locator('pre')).toHaveText(
    'Read into A\nIncrease B by A',
  )
  await page.getByRole('button', { name: 'Transfer selected drafts' }).click()
  const transfer = page.getByRole('button', {
    name: 'Transfer selected drafts',
  })
  await expect(transfer).toBeDisabled()
  await page.getByRole('checkbox', { name: 'Robot path' }).check()
  await transfer.click()
  await expect(
    page.getByRole('listitem').filter({ hasText: 'Robot path' }),
  ).toHaveCount(1)
})

test('manual finish freezes the local result and failed validation can return to pending', async ({
  page,
}) => {
  await page.goto(story('screens-practice--timed-set'))
  await page.getByRole('button', { name: 'Start practice' }).click()
  await page.getByLabel('Your answer').fill('12')
  await page.getByRole('button', { name: 'Check answer' }).click()
  await page.getByRole('button', { name: 'Finish practice' }).click()
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Finish practice' })
    .click()
  await expect(
    page.getByRole('heading', { name: 'Local result · 1 / 2' }),
  ).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Practice complete' }),
  ).toBeFocused()
  await page.getByRole('button', { name: 'View history' }).click()
  await expect(page.getByText('Grouping set, revision 2')).toBeVisible()
  await page.goto(story('screens-practice--history', 'error'))
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('status')).toHaveText('Validation pending')
})

test('recovered source wraps on a short phone at double text size while preserving exact data', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto(story('screens-continuity--drafts', 'restore'))
  await page.addStyleTag({ content: 'html {font-size:200%}' })
  const code = page.getByRole('main').locator('pre')
  await expect(code).toHaveText('Read into A\nIncrease B by A\nPrint box B')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  )
})

test('return from a private draft keeps the sample profile and task', async ({
  page,
}) => {
  await page.goto(story('screens-continuity--drafts'))
  await page.getByRole('link', { name: 'Open activity' }).click()
  await expect(
    page.getByRole('heading', { name: 'Three trays', exact: true }),
  ).toBeVisible()
  await expect(
    page.getByText('Saved on this device', { exact: true }),
  ).toBeVisible()
  await page
    .getByRole('banner')
    .getByRole('button', { name: 'More', exact: true })
    .click()
  await expect(
    page.getByRole('menuitem', { name: 'Mika', exact: true }),
  ).toBeVisible()
})

test('a learner on a short phone can close the task, reach the first instruction and distinguish Check from Results', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 })
  const url = new URL(story('screens-laboratory--build'))
  url.searchParams.set('globals', 'locale:pl;theme:light')
  await page.goto(url.href)
  const row = page.locator('[data-labor-program] li').first()
  await expect(row).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const task = page.locator('[data-labor-anatomy=task] > details')
  await expect(task).toHaveJSProperty('open', true)
  await task.locator('summary').press('Enter')
  await expect(task).toHaveJSProperty('open', false)
  await expect(row).toBeInViewport()
  await row.scrollIntoViewIfNeeded()
  await expect(row).toBeInViewport({ ratio: 1 })
  await expect(
    page.getByRole('tab', { name: 'Wyniki', exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Sprawdź', exact: true }),
  ).toHaveCount(1)
})

test('the sign-in waiting state keeps guest access available', async ({
  page,
}) => {
  await page.goto(story('screens-account--access', 'limited'))
  await expect(
    page.getByRole('button', { name: 'Sign in', exact: true }),
  ).toBeDisabled()
  await expect(
    page.getByRole('button', { name: 'Sign in', exact: true }),
  ).toHaveAccessibleDescription(
    'Wait a little before trying again. You can continue learning as a guest.',
  )
  await page.getByRole('link', { name: 'Learn as a guest' }).click()
  await expect(page).toHaveURL(/screens-learning--home/)
})

test('the editor keeps its desktop width when reading instructions and the phone palette opens on demand', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1152, height: 850 })
  await page.goto(story('screens-laboratory--build'))
  const task = page.locator('[data-labor-anatomy=task]')
  const editor = page.locator('[data-labor-anatomy=editor]')
  const choice = page
    .locator('[data-instruction-palette]')
    .getByRole('button', { name: 'Start a new line' })
  await expect(choice).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const width = () => editor.evaluate((el) => el.getBoundingClientRect().width)
  const before = await width()
  const lineCount = () =>
    choice.getByText('Start a new line', { exact: true }).evaluate((el) => {
      const range = document.createRange()
      range.selectNodeContents(el)
      return range.getClientRects().length
    })
  expect(await lineCount()).toBe(1)
  await task.locator('summary').click()
  expect(await width()).toBeCloseTo(before, 2)
  expect(await lineCount()).toBe(1)
  await page.setViewportSize({ width: 320, height: 568 })
  const toggle = page.locator('[data-labor-palette] summary')
  await expect(toggle).toBeVisible()
  await expect(choice).toBeHidden()
  await toggle.focus()
  await page.keyboard.press('Enter')
  await expect(choice).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Line 03', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true')
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%'
  })
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320)
})
