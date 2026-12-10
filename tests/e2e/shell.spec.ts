import { expect, test } from '@playwright/test'

test('switches language, navigates and restores a deep link', async ({
  page,
}) => {
  await page.goto('/#/exercise/mineral-label')
  await expect(
    page.getByRole('heading', { name: 'Zadanie', exact: true }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'EN' }).click()
  await page.getByRole('link', { name: 'Progress' }).click()
  await page.goBack()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(
    page.getByRole('heading', { name: 'Exercise', exact: true }),
  ).toBeVisible()
})

test('keeps the language usable when saving is blocked', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('Storage blocked', 'SecurityError')
    }
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'EN' }).click()
  await expect(page.getByRole('status')).toContainText('only in this tab')
  await page.getByRole('link', { name: 'Progress' }).click()
  await expect(page.getByRole('heading', { name: 'Progress' })).toBeVisible()
})

test('root and named playground agree while the brand opens the usable home entry', async ({
  page,
}) => {
  for (const hash of ['', '#/', '#/playground']) {
    await page.goto('/' + hash)
    await expect(
      page.getByRole('heading', { name: 'Pracownia', exact: true }),
    ).toBeVisible()
    await expect(
      page.getByRole('banner').getByRole('link', { name: 'Pracownia' }),
    ).toHaveAttribute('aria-current', 'page')
  }
  await page.getByRole('link', { name: 'AlgoLab · Start' }).click()
  await expect(page).toHaveURL(/#\/home$/)
  await page.getByRole('button', { name: 'Wykonaj krok' }).click()
  await expect(page.locator('[data-box="A"] strong')).toHaveText('3')
  await expect(page.locator('[data-box="A"] strong')).toBeVisible()
  await expect(
    page.locator(
      'a[href="#/academy"],a[href="#/training"],a[href="#/account"]',
    ),
  ).toHaveCount(0)
  await page.goto('/#/academy')
  await expect(
    page.getByRole('heading', { name: 'Nie ma takiej strony' }),
  ).toBeVisible()
})
test('keyboard theme choice survives reload, overrides the OS, and can return to system appearance', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/')
  const select = page.getByRole('combobox', { name: 'Motyw' })
  await select.focus()
  await select.press('Enter')
  await expect(
    page.getByRole('option', { name: 'Systemowy', exact: true }),
  ).toBeFocused()
  await page.keyboard.press('End')
  await expect(
    page.getByRole('option', { name: 'Ciemny', exact: true }),
  ).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(select).toHaveText('Ciemny')
  await page.reload()
  await expect(select).toHaveText('Ciemny')
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark')
  await expect(page.locator('body')).toHaveCSS(
    'background-color',
    'rgb(23, 27, 40)',
  )
  await expect(
    page.locator('meta[name="theme-color"][media="all"]'),
  ).toHaveAttribute('content', '#171b28')
  await select.press('Enter')
  await expect(
    page.getByRole('option', { name: 'Ciemny', exact: true }),
  ).toBeFocused()
  await page.keyboard.press('Home')
  await expect(
    page.getByRole('option', { name: 'Systemowy', exact: true }),
  ).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'light')
  await expect(
    page.locator('meta[name="theme-color"][media="all"]'),
  ).toHaveCount(0)
})
