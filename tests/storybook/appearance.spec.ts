import { expect, test, type Page } from '@playwright/test'
import { app, catalog } from './deployment'

type Scheme = 'light' | 'dark'
const palette = {
  light: { canvas: 'rgb(244, 246, 251)', panel: 'rgb(255, 255, 255)' },
  dark: { canvas: 'rgb(23, 27, 40)', panel: 'rgb(33, 39, 56)' },
} as const

async function expectTheme(
  surface: Page,
  preference: 'System' | 'Light' | 'Dark',
  rendered: Scheme,
) {
  const selector = surface.getByRole('combobox', { name: 'Theme', exact: true })
  await expect(selector).toHaveText(preference)
  await expect(surface.locator('html')).toHaveCSS('color-scheme', rendered)
  for (const selector of ['body', '[data-learner-shell]']) {
    await expect(surface.locator(selector)).toHaveCSS(
      'background-color',
      palette[rendered].canvas,
    )
  }
  await expect(surface.getByRole('banner')).toHaveCSS(
    'background-color',
    palette[rendered].panel,
  )
}

async function expectPopup(
  surface: Page,
  role: 'menu' | 'listbox',
  scheme: Scheme,
) {
  const popup = surface.getByRole(role)
  await expect(popup).toHaveCSS('color-scheme', scheme)
  await expect(popup).toHaveCSS('background-color', palette[scheme].panel)
}

test('the learner theme, visible story surfaces and open menus follow the same preference', async ({
  page: preview,
}) => {
  await preview.emulateMedia({ colorScheme: 'light' })
  await preview.goto(
    catalog +
      'iframe.html?id=screens-learning--library&viewMode=story&globals=locale:en;theme:dark',
  )
  const theme = preview.getByRole('combobox', { name: 'Theme', exact: true })
  await expectTheme(preview, 'Dark', 'dark')
  await theme.press('Enter')
  await expectPopup(preview, 'listbox', 'dark')
  await preview.keyboard.press('Escape')
  await expect(theme).toBeFocused()
  await preview.getByText('Theme', { exact: true }).click()
  await expectPopup(preview, 'listbox', 'dark')
  await preview.getByRole('option', { name: 'System', exact: true }).click()
  await expectTheme(preview, 'System', 'light')

  const filter = preview.getByRole('combobox', { name: 'Material type' })
  await filter.press('Enter')
  await expectPopup(preview, 'listbox', 'light')
  await preview.emulateMedia({ colorScheme: 'dark' })
  await expectPopup(preview, 'listbox', 'dark')
  await preview.keyboard.press('Escape')
  await expect(filter).toBeFocused()
  await expectTheme(preview, 'System', 'dark')

  await theme.press('Enter')
  await preview.getByRole('option', { name: 'Light', exact: true }).click()
  await expectTheme(preview, 'Light', 'light')
  const more = preview.getByRole('button', { name: 'More', exact: true })
  await more.press('Enter')
  await expectPopup(preview, 'menu', 'light')
  await preview.keyboard.press('Escape')
  await expect(more).toBeFocused()
  await theme.press('Enter')
  await expectPopup(preview, 'listbox', 'light')
  await preview.getByRole('option', { name: 'System', exact: true }).click()
  const next = preview.getByRole('link', { name: 'Academy', exact: true })
  await expect(next).toHaveAttribute('href', /theme%3Asystem/)
  await next.click()
  await expect(
    preview.getByRole('heading', {
      name: 'From counting to a program',
      exact: true,
    }),
  ).toBeVisible()
  await expectTheme(preview, 'System', 'dark')
})

test('the production theme survives a route and reload, and System follows a live OS change in the open picker', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto(app + '#/home')
  await page.getByRole('button', { name: 'EN', exact: true }).click()
  await expectTheme(page, 'System', 'dark')
  const theme = page.getByRole('combobox', { name: 'Theme', exact: true })
  await theme.press('Enter')
  await expectPopup(page, 'listbox', 'dark')
  await page.getByRole('option', { name: 'Light', exact: true }).click()
  await expectTheme(page, 'Light', 'light')
  await page.getByRole('link', { name: 'Progress', exact: true }).click()
  await page.reload()
  await expect(page).toHaveURL(/#\/progress$/)
  await expectTheme(page, 'Light', 'light')
  await theme.press('Enter')
  await expectPopup(page, 'listbox', 'light')
  await page.getByRole('option', { name: 'System', exact: true }).click()
  await expectTheme(page, 'System', 'dark')
  await theme.press('Enter')
  await page.emulateMedia({ colorScheme: 'light' })
  await expectPopup(page, 'listbox', 'light')
  await page.keyboard.press('Escape')
  await expect(theme).toBeFocused()
  await expectTheme(page, 'System', 'light')
})
