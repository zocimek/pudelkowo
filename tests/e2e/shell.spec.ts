import { expect, test } from '@playwright/test'

test('switches language, navigates and restores a deep link', async ({ page }) => {
  await page.goto('/#/exercise/mineral-label')
  await expect(page.getByRole('heading', { name: 'Zadanie', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'EN' }).click()
  await page.getByRole('link', { name: 'Progress' }).click()
  await page.goBack()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.getByRole('heading', { name: 'Exercise', exact: true })).toBeVisible()
})
