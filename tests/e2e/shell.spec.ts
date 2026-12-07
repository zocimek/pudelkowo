import { expect, test } from '@playwright/test'

test('switches language, navigates and restores a deep link', async ({
  page,
}) => {
  await page.goto('/#/exercise/mineral-label')
  await expect(
    page.getByRole('heading', { name: 'Zadanie', exact: true }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'EN' }).click()
  await page.getByRole('banner').locator('summary').click()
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
  await page.getByRole('banner').locator('summary').click()
  await page.getByRole('link', { name: 'Progress' }).click()
  await expect(page.getByRole('heading', { name: 'Progress' })).toBeVisible()
})
