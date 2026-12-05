import { expect, test, type Page } from '@playwright/test'
import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'

const app = 'http://127.0.0.1:4181/pudelkowo/app/'
const catalog = 'http://127.0.0.1:4182/pudelkowo/catalog/'
const fixture = 'PUDELKOWO_STORYBOOK_SYNTHETIC_INPUT'
const exercise = app + '#/exercise/mineral-label'

async function observeDeployment(page: Page, base: string) {
  const failures: string[] = []
  await page.route(/^https?:/, async (route) => {
    const url = route.request().url()
    if (url.startsWith(base)) return route.continue()
    failures.push('Outside deployment: ' + url)
    await route.abort()
  })
  page.on('response', (response) => {
    if (response.status() >= 400)
      failures.push(response.status() + ' ' + response.url())
  })
  page.on('pageerror', (error) => failures.push(error.message))
  return failures
}

async function bundledFixtureFiles(directory: string) {
  const matches: string[] = []
  for (const entry of await readdir(directory, {
    recursive: true,
    withFileTypes: true,
  })) {
    if (entry.isFile()) {
      const file = join(entry.parentPath, entry.name)
      if ((await readFile(file)).includes(fixture)) matches.push(file)
    }
  }
  return matches
}

test('the fixture sentinel ships exclusively in the static catalog', async () => {
  expect(await bundledFixtureFiles('storybook-static')).not.toEqual([])
  expect(await bundledFixtureFiles('dist')).toEqual([])
})

test('attached documentation exposes the public API and updates its embedded example', async ({
  page,
}, testInfo) => {
  const failures = await observeDeployment(page, catalog)
  await page.goto(catalog + '?path=/docs/foundations-focus-and-motion--docs')
  const docs = page.frameLocator('#storybook-preview-iframe')
  await expect(docs.locator('[data-fixture="' + fixture + '"]')).toBeVisible()
  const field = docs.getByRole('textbox', {
    name: 'Starting input',
    exact: true,
  })
  await expect(field).toBeEnabled()
  const args = docs.locator('table.docblock-argstable').last()
  for (const prop of ['label', 'disabled', 'onChange']) {
    await expect(
      args
        .getByRole('row')
        .filter({ has: docs.getByText(prop, { exact: true }) }),
    ).toHaveCount(1)
  }

  const controls = docs.getByRole('table').filter({
    has: docs.getByRole('columnheader', { name: 'Control', exact: true }),
  })
  const callback = controls
    .getByRole('row')
    .filter({ has: docs.getByRole('cell', { name: 'onChange', exact: true }) })
  await expect(callback.getByRole('cell').last()).toHaveText('-')
  const label = controls
    .getByRole('row')
    .filter({ has: docs.getByRole('cell', { name: 'label', exact: true }) })
  await label.getByRole('button', { name: 'Set string' }).click()
  await label.getByRole('textbox').fill('Input for this example')
  const edited = docs.getByRole('textbox', {
    name: 'Input for this example',
    exact: true,
  })
  await expect(edited).toBeEnabled()
  await controls.getByRole('switch', { name: 'disabled' }).press('Space')
  await expect(edited).toBeDisabled()
  await docs.getByRole('button', { name: 'Reset controls' }).click()
  await expect(field).toBeEnabled()
  await expect(edited).toHaveCount(0)

  await testInfo.attach('attached-mdx', {
    body: await page.screenshot(),
    contentType: 'image/png',
  })
  expect(failures).toEqual([])
})

for (const appearance of [
  {
    theme: 'light',
    locale: 'en',
    label: 'Starting input',
    canvas: 'rgb(250, 247, 239)',
    text: 'rgb(35, 55, 80)',
  },
  {
    theme: 'dark',
    locale: 'pl',
    label: 'Dane początkowe',
    canvas: 'rgb(20, 27, 42)',
    text: 'rgb(243, 242, 235)',
  },
] as const) {
  test(`the application and ${appearance.theme} preview render the approved canvas and text`, async ({
    page,
    context,
  }) => {
    const appFailures = await observeDeployment(page, app)
    await page.emulateMedia({ colorScheme: appearance.theme })
    await page.goto(exercise)
    await expect(
      page.getByRole('heading', { name: 'Zadanie', exact: true }),
    ).toBeVisible()
    const preview = await context.newPage()
    const catalogFailures = await observeDeployment(preview, catalog)
    const query = new URLSearchParams({
      id: 'foundations-focus-and-motion--playground',
      viewMode: 'story',
      globals: `theme:${appearance.theme};locale:${appearance.locale}`,
    })
    await preview.goto(catalog + 'iframe.html?' + query)
    await expect(
      preview.getByRole('textbox', { name: appearance.label, exact: true }),
    ).toBeVisible()
    await expect(preview.locator('html')).toHaveAttribute(
      'lang',
      appearance.locale,
    )
    for (const body of [page.locator('body'), preview.locator('body')]) {
      await expect(body).toHaveCSS('background-color', appearance.canvas)
      await expect(body).toHaveCSS('color', appearance.text)
    }
    expect([...appFailures, ...catalogFailures]).toEqual([])
  })
}

test('a saved locale survives reloading a nested legacy exercise URL', async ({
  page,
}) => {
  const failures = await observeDeployment(page, app)
  await page.goto(exercise)
  await page.evaluate(() => localStorage.setItem('pudelkowo-language', 'en'))
  await page.reload()
  await expect(
    page.getByRole('heading', { name: 'Exercise', exact: true }),
  ).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page).toHaveURL(exercise)
  expect(failures).toEqual([])
})

test('a denied storage origin permits a session locale and direct reload', async ({
  page,
}) => {
  const failures = await observeDeployment(page, app)
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Storage denied', 'SecurityError')
      },
    })
  })
  await page.goto(exercise)
  await page.getByRole('button', { name: 'EN' }).click()
  await expect(page.getByRole('status')).toContainText('only in this tab')
  await expect(
    page.getByRole('heading', { name: 'Exercise', exact: true }),
  ).toBeVisible()
  await page.reload()
  await expect(
    page.getByRole('heading', { name: 'Zadanie', exact: true }),
  ).toBeVisible()
  await expect(page).toHaveURL(exercise)
  expect(failures).toEqual([])
})
