import { expect, test } from '@playwright/test'
import type { APIRequestContext, Page } from '@playwright/test'

import { app, exercise, observeDeployment } from './deployment'

async function openExercise(page: Page, request: APIRequestContext) {
  const failures = await observeDeployment(page, app)
  const [asset] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().startsWith(app + 'assets/') &&
        response.request().resourceType() === 'script',
    ),
    page.goto(exercise),
  ])
  expect(asset.status()).toBe(200)
  const rootAsset = new URL(asset.url().slice(app.length), new URL('/', app))
  for (const [url, status] of [
    [asset.url(), 200],
    [rootAsset.href, 404],
  ] as const) {
    const response = await request.get(url, { maxRedirects: 0 })
    expect(response.status(), url).toBe(status)
  }
  await expectExercise(page, 'pl')
  return failures
}

async function expectExercise(page: Page, locale: 'pl' | 'en') {
  await expect(page).toHaveURL(exercise)
  await expect(
    page.getByRole('heading', {
      name: locale === 'pl' ? 'Zadanie' : 'Exercise',
      exact: true,
    }),
  ).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', locale)
}

async function visitProgress(page: Page) {
  await page.getByRole('link', { name: 'Progress' }).click()
  await expect(page).toHaveURL(app + '#/progress')
  await expect(
    page.getByRole('heading', { name: 'Progress', exact: true }),
  ).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
}

test('a saved locale survives reloading a nested legacy exercise URL', async ({
  page,
  request,
}) => {
  const failures = await openExercise(page, request)
  await page.getByRole('button', { name: 'EN' }).click()
  await expectExercise(page, 'en')
  expect(
    await page.evaluate(() => localStorage.getItem('pudelkowo-language')),
  ).toBe('en')
  await visitProgress(page)
  await page.goBack()
  await expectExercise(page, 'en')
  await page.reload()
  await expectExercise(page, 'en')

  await page.evaluate(() => localStorage.setItem('pudelkowo-language', 'pl'))
  await page.reload()
  await expectExercise(page, 'pl')
  expect(failures).toEqual([])
})

test('a denied storage origin permits a session locale and direct reload', async ({
  page,
  request,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Storage denied', 'SecurityError')
      },
    })
  })
  const failures = await openExercise(page, request)
  await page.getByRole('button', { name: 'EN' }).click()
  const languageWarning = page
    .getByRole('status')
    .getByText('Your language choice will last only in this tab.', {
      exact: true,
    })
  await expect(languageWarning).toBeVisible()
  await expectExercise(page, 'en')
  const theme = page.getByRole('combobox', { name: 'Theme' })
  await theme.click()
  await page.getByRole('option', { name: 'Dark', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Your theme choice')
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark')
  await visitProgress(page)
  await expect(languageWarning).toBeVisible()
  await page.goBack()
  await expectExercise(page, 'en')
  await expect(languageWarning).toBeVisible()
  await page.reload()
  await expect(page.getByRole('combobox', { name: 'Motyw' })).toHaveText(
    'Systemowy',
  )
  await expectExercise(page, 'pl')
  expect(failures).toEqual([])
})
