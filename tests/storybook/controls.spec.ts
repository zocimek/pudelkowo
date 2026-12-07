import { expect, test } from '@playwright/test'
const catalog = 'http://127.0.0.1:4182/pudelkowo/catalog/'
for (const component of [
  'button',
  'textfield',
  'select',
  'disclosure',
  'header',
] as const) {
  test(
    'attached ' + component + ' example reflects Controls edits and reset',
    async ({ page }) => {
      const header = component === 'header'
      await page.goto(
        catalog +
          '?path=/docs/' +
          (header ? 'product' : 'base') +
          '-' +
          component +
          '--docs&globals=locale:pl',
      )
      const docs = page.frameLocator('#storybook-preview-iframe')
      const controls = docs.getByRole('table').filter({
        has: docs.getByRole('columnheader', { name: 'Control', exact: true }),
      })
      const row = controls.getByRole('row').filter({
        has: docs.getByRole('cell', {
          name: header ? 'locale' : 'label',
          exact: true,
        }),
      })
      const preview = docs.locator('.docs-story')
      if (header) {
        const select = row.getByRole('combobox')
        await select.selectOption({ label: 'pl' })
        await expect(
          preview.getByRole('navigation', { name: 'Nawigacja' }),
        ).toBeVisible()
        await select.selectOption({ label: 'en' })
        await expect(
          preview.getByRole('navigation', { name: 'Navigation' }),
        ).toBeVisible()
        await select.selectOption({ label: 'pl' })
      } else {
        const expected = {
          button: 'Krok',
          textfield: 'Dane początkowe',
          select: 'Instrukcja',
          disclosure: 'Pokaż podpowiedź',
        }[component]
        const original =
          component === 'select'
            ? preview.getByRole('combobox', { name: expected, exact: true })
            : preview.getByText(expected, { exact: true })
        await expect(original).toBeVisible()
        await row.getByRole('textbox').fill('Revised example')
        await expect(
          component === 'select'
            ? preview.getByRole('combobox', {
                name: 'Revised example',
                exact: true,
              })
            : preview.getByText('Revised example', { exact: true }),
        ).toBeVisible()
        await docs.getByRole('button', { name: 'Reset controls' }).click()
        await expect(original).toBeVisible()
        return
      }
      await docs.getByRole('button', { name: 'Reset controls' }).click()
      await expect(
        preview.getByRole('navigation', { name: 'Navigation' }),
      ).toBeVisible()
    },
  )
}

for (const locale of ['pl', 'en'])
  for (const theme of ['light', 'dark']) {
    test(
      'native disclosure activation and 48 px controls in ' +
        locale +
        ' ' +
        theme,
      async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 568 })
        for (const [id, selector] of [
          ['button--disabled', 'button'],
          ['textfield--empty', 'input'],
          ['select--long-option', '[role="combobox"]'],
          ['disclosure--closed', 'summary'],
        ] as const) {
          await page.goto(
            catalog +
              'iframe.html?id=base-' +
              id +
              '&viewMode=story&globals=locale:' +
              locale +
              ';theme:' +
              theme,
          )
          const target = page.locator('#storybook-root').locator(selector)
          await expect(target).toBeVisible()
          const rect = await target.boundingBox()
          expect(rect!.width).toBeGreaterThanOrEqual(48)
          expect(rect!.height).toBeGreaterThanOrEqual(48)
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth),
          ).toBeLessThanOrEqual(320)
          if (selector === 'summary') {
            await target.focus()
            await page.keyboard.press('Enter')
            await expect(
              page.locator('#storybook-root details'),
            ).toHaveAttribute('open', '')
            await page.keyboard.press('Space')
            await expect(
              page.locator('#storybook-root details'),
            ).not.toHaveAttribute('open', '')
            await expect(target).toBeFocused()
          }
        }
      },
    )
  }

test('the mobile catalog header restores focus on Escape, marks secondary location and closes on selection', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto(
    catalog +
      'iframe.html?id=screens-practice--history&viewMode=story&globals=locale:en;theme:light',
  )
  const header = page.getByRole('banner')
  const menu = header.getByRole('button', { name: 'Navigation · Progress' })
  const more = header.getByRole('button', { name: 'More', exact: true })
  await menu.press('Enter')
  await expect(more).toHaveAccessibleName('More')
  await expect(more).toHaveAttribute('aria-current', 'location')
  await more.press('Enter')
  await page.getByRole('menuitem', { name: 'Training' }).press('Escape')
  await expect(more).toBeFocused()
  await expect(more).toHaveAttribute('aria-expanded', 'false')
  await more.press('Escape')
  await expect(menu).toBeFocused()
  await expect(menu).toHaveAttribute('aria-expanded', 'false')
  await menu.press('Enter')
  await more.press('Enter')
  await page.getByRole('menuitem', { name: 'Training' }).press('Enter')
  await expect(
    header.getByRole('button', { name: 'Navigation · Training' }),
  ).toHaveAttribute('aria-expanded', 'false')
})

test('Escape in the standalone mobile Header closes More before Navigation', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto(
    catalog +
      'iframe.html?id=product-header--exercise-location&viewMode=story&globals=locale:en;theme:light',
  )
  const navigation = page.getByRole('button', { name: 'Navigation · Library' })
  const more = page.getByRole('button', { name: 'More', exact: true })
  await navigation.click()
  await more.press('ArrowDown')
  await expect(page.getByRole('menuitem').first()).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(more).toBeFocused()
  await expect(navigation).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('Escape')
  await expect(navigation).toBeFocused()
  await expect(navigation).toHaveAttribute('aria-expanded', 'false')
})

test('the manager toolbar and learner picker control the same theme in both directions', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto(
    catalog +
      '?path=/story/screens-learning--library&globals=locale:en;theme:light',
  )
  const preview = page.frameLocator('#storybook-preview-iframe')
  const theme = preview.getByRole('combobox', { name: 'Theme' })
  await expect(theme).toHaveText('Light')
  await page.getByRole('button', { name: 'light light' }).click()
  await page.getByRole('option', { name: 'dark', exact: true }).click()
  await expect(theme).toHaveText('Dark')
  await expect(preview.locator('body')).toHaveCSS(
    'background-color',
    'rgb(23, 27, 40)',
  )
  await theme.press('Enter')
  await preview.getByRole('option', { name: 'System', exact: true }).click()
  await expect(
    page.getByRole('button', { name: 'system system' }),
  ).toBeVisible()
  await page.emulateMedia({ colorScheme: 'light' })
  await expect(preview.locator('body')).toHaveCSS(
    'background-color',
    'rgb(244, 246, 251)',
  )
  await expect(theme).toHaveText('System')
})
